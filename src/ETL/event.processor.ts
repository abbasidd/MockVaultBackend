import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Portfolio } from 'src/entities/portfolio.entity';
import { User } from 'src/entities/user.entity';

export interface DepositJobData {
  userAddress: string;
  tokenAddress: string;
  amount: string;
  txHash: string;
}

@Processor('eventQueue')
export class EventProcessor extends WorkerHost {
  private readonly logger = new Logger(EventProcessor.name);

  constructor(
    @InjectRepository(Portfolio)
    private portfolioRepository: Repository<Portfolio>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {
    super();
  }

  async process(job: Job<DepositJobData, any, string>): Promise<any> {
    const { userAddress, tokenAddress, amount, txHash } = job.data;

    this.logger.log(
      `Processing Deposit Job ${job.id} for User: ${userAddress} | Tx: ${txHash}`,
    );

    try {
      const localUser = await this.userRepository.findOne({
        where: { walletAddress: userAddress },
      });

      if (!localUser) {
        this.logger.warn(
          `Deposit from unregistered wallet: ${userAddress}. Tx: ${txHash}. Skipping portfolio update.`,
        );
        return;
      }

      const uniqueKey = `${localUser.id}-${tokenAddress.toLowerCase()}`;

      let portfolio = await this.portfolioRepository.findOne({
        where: { uniqueUserToken: uniqueKey },
      });

      if (!portfolio) {
        portfolio = this.portfolioRepository.create({
          userId: localUser.id,
          tokenAddress,
          balance: '0',
          uniqueUserToken: uniqueKey,
        });
      }

      const currentBalance = BigInt(portfolio.balance);
      const depositAmount = BigInt(amount);
      const newBalance = currentBalance + depositAmount;

      portfolio.balance = newBalance.toString();
      await this.portfolioRepository.save(portfolio);

      this.logger.log(
        `SUCCESS: Portfolio updated for User ID: ${localUser.id}. New Balance: ${newBalance.toString()}`,
      );
    } catch (e) {
      this.logger.error(
        `Failed to process job ${job.id} (Tx: ${txHash}): ${e.message}`,
        e.stack,
      );

      throw new Error('Failed to update portfolio state.');
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.debug(`Job ${job.id} completed.`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, err: Error) {
    this.logger.error(`Job ${job.id} failed with error: ${err.message}`);
  }
}
