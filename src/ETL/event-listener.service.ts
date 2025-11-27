import {
  Injectable,
  OnModuleInit,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JsonRpcProvider, Contract, Log, Interface } from 'ethers';

import VAULT_ABI from './abis/vault.abi';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { BlockCheckpoint } from 'src/entities/block-checkpoint.entity';
import { DepositJobData } from './event.processor';

const CHECKPOINT_KEY = 'vault_deposit_listener';
const POLL_INTERVAL_MS = 10000;
const BLOCKS_PER_CHECK = 1000;

@Injectable()
export class EventListenerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventListenerService.name);
  private vaultContractInterface: Interface;
  private provider: JsonRpcProvider;
  private vaultAddress: string;
  private listenerInterval: NodeJS.Timeout;

  constructor(
    @InjectRepository(BlockCheckpoint)
    private checkpointRepository: Repository<BlockCheckpoint>,

    @InjectQueue('eventQueue')
    private eventQueue: Queue<DepositJobData>,
  ) {
    this.vaultAddress = process.env.MOCK_VAULT_ADDRESS;
    const rpcUrl = process.env.SEPOLIA_RPC_URL;

    if (!rpcUrl || !this.vaultAddress) {
      this.logger.error(
        'RPC URL or MOCK_VAULT_ADDRESS is missing. Event listener disabled.',
      );
      this.provider = null;
    } else {
      this.provider = new JsonRpcProvider(rpcUrl);

      this.vaultContractInterface = new Interface(VAULT_ABI);
    }
  }

  onModuleInit() {
    if (this.provider && this.vaultAddress) {
      this.startPolling();
    }
  }

  onModuleDestroy() {
    this.stopPolling();
  }

  private async getLastProcessedBlock(): Promise<number> {
    const checkpoint = await this.checkpointRepository.findOne({
      where: { key: CHECKPOINT_KEY },
    });

    const fallbackStartBlock = Number(process.env.ETL_START_BLOCK || 0);

    if (checkpoint) {
      this.logger.log(
        `Resuming listening from block: ${checkpoint.lastBlockNumber + 1}`,
      );

      return checkpoint.lastBlockNumber + 1;
    }

    this.logger.log(
      `No checkpoint found. Starting from block: ${fallbackStartBlock}`,
    );
    return fallbackStartBlock;
  }

  private async updateLastProcessedBlock(blockNumber: number): Promise<void> {
    let checkpoint = await this.checkpointRepository.findOneBy({
      key: CHECKPOINT_KEY,
    });

    if (checkpoint) {
      checkpoint.lastBlockNumber = blockNumber;
    } else {
      checkpoint = this.checkpointRepository.create({
        key: CHECKPOINT_KEY,
        lastBlockNumber: blockNumber,
      });
    }

    await this.checkpointRepository.save(checkpoint);
    this.logger.debug(`Checkpoint updated to block: ${blockNumber}`);
  }

  private startPolling() {
    this.listenerInterval = setInterval(
      () => this.pollForEvents(),
      POLL_INTERVAL_MS,
    );
    this.logger.log(
      `Starting block polling every ${POLL_INTERVAL_MS / 1000}s.`,
    );

    this.pollForEvents();
  }

  private stopPolling() {
    if (this.listenerInterval) {
      clearInterval(this.listenerInterval);
      this.logger.log('Stopped block polling.');
    }
  }

  private async pollForEvents() {
    try {
      const fromBlock = await this.getLastProcessedBlock();
      const latestBlock = await this.provider.getBlockNumber();

      if (latestBlock < fromBlock) {
        this.logger.debug('Latest block is behind checkpoint. Waiting...');
        return;
      }

      let toBlock = Math.min(latestBlock, fromBlock + BLOCKS_PER_CHECK);

      if (toBlock < fromBlock) {
        toBlock = fromBlock;
      }

      this.logger.log(`Scanning blocks from ${fromBlock} to ${toBlock}...`);

      const depositEventTopic =
        this.vaultContractInterface.getEvent('Deposit')?.topicHash;

      if (!depositEventTopic) {
        this.logger.error(
          "Vault ABI is missing the 'Deposit' event definition. Check VAULT_ABI file.",
        );
        return;
      }

      const logs: Log[] = await this.provider.getLogs({
        address: this.vaultAddress,
        topics: [depositEventTopic],
        fromBlock,
        toBlock,
      });

      if (logs.length > 0) {
        this.logger.log(
          `Found ${logs.length} Deposit events in range ${fromBlock}-${toBlock}. Queueing jobs...`,
        );

        for (const log of logs) {
          const parsedLog = this.vaultContractInterface.parseLog(log);

          if (parsedLog) {
            const jobData: DepositJobData = {
              userAddress: parsedLog.args['user'],
              tokenAddress: parsedLog.args['token'],
              amount: parsedLog.args['amount'].toString(),
              txHash: log.transactionHash,
            };

            await this.eventQueue.add(
              `deposit-${log.transactionHash}`,
              jobData,
              { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
            );
          }
        }
      }

      if (toBlock >= fromBlock) {
        await this.updateLastProcessedBlock(toBlock);
      }
    } catch (error) {
      this.logger.error(
        `Error during event polling: ${error.message}`,
        error.stack,
      );
    }
  }
}
