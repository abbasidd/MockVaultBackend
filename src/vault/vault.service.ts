import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ethers, Contract, JsonRpcProvider, Interface } from 'ethers';

import VAULT_ABI from '../ETL/abis/vault.abi';
import ERC20_ABI from '../ETL/abis/erc20.abi';

@Injectable()
export class VaultService {
  private readonly logger = new Logger(VaultService.name);
  private provider: JsonRpcProvider;
  private vaultAddress: string;
  private tokenAddress: string;
  private vaultInterface: Interface;
  private erc20Interface: Interface;

  constructor() {
    this.vaultAddress = process.env.MOCK_VAULT_ADDRESS;
    this.tokenAddress = process.env.MOCK_TOKEN_ADDRESS;
    const rpcUrl = process.env.SEPOLIA_RPC_URL;

    if (!this.vaultAddress || !this.tokenAddress || !rpcUrl) {
      this.logger.error(
        'Vault or Token addresses or RPC URL are not configured in environment variables.',
      );
    }

    this.provider = new ethers.JsonRpcProvider(rpcUrl);

    this.vaultInterface = new Interface(VAULT_ABI);
    this.erc20Interface = new Interface(ERC20_ABI);
  }

  async getAllowance(ownerAddress: string): Promise<string> {
    if (!this.vaultAddress || !this.tokenAddress) {
      throw new InternalServerErrorException('Vault is not configured.');
    }

    const tokenContract = new Contract(
      this.tokenAddress,
      this.erc20Interface,
      this.provider,
    );

    const allowance: bigint = await tokenContract.allowance(
      ownerAddress,
      this.vaultAddress,
    );

    return allowance.toString();
  }

  async constructDepositTransaction(
    userAddress: string,
    amount: string,
  ): Promise<ethers.TransactionRequest> {
    if (!this.vaultAddress || !this.tokenAddress) {
      throw new InternalServerErrorException('Vault is not configured.');
    }

    const amountWei: bigint = ethers.parseUnits(amount, 18);

    const callData = this.vaultInterface.encodeFunctionData('deposit', [
      amountWei,
      this.tokenAddress,
    ]);

    const estimatedGas = await this.provider.estimateGas({
      from: userAddress,
      to: this.vaultAddress,
      data: callData,

      gasPrice: BigInt(0),
    });

    const gasLimit = (estimatedGas * BigInt(120)) / BigInt(100);

    const feeData = await this.provider.getFeeData();

    const unsignedTransaction: ethers.TransactionRequest = {
      from: userAddress,
      to: this.vaultAddress,
      data: callData,
      value: 0,

      gasLimit: gasLimit,
      maxFeePerGas: feeData.maxFeePerGas || undefined,
      maxPriorityFeePerGas: feeData.maxPriorityFeePerGas || undefined,

      nonce: await this.provider.getTransactionCount(userAddress, 'pending'),
    };

    this.logger.log(`Constructed unsigned transaction for ${userAddress}`);

    return unsignedTransaction;
  }

  async submitSignedTransaction(
    signedRawTx: string,
  ): Promise<{ txHash: string; status: string }> {
    this.logger.log(
      `Broadcasting transaction: ${signedRawTx.substring(0, 30)}...`,
    );

    try {
      const txResponse = await this.provider.broadcastTransaction(signedRawTx);

      const txHash = txResponse.hash;
      this.logger.log(`Transaction submitted. Hash: ${txHash}`);

      const receipt = await txResponse.wait(1);

      if (receipt.status === 1) {
        this.logger.log(`Transaction confirmed successfully: ${txHash}`);
        return { txHash, status: 'Success' };
      } else if (receipt.status === 0) {
        this.logger.error(`Transaction failed on-chain (reverted): ${txHash}`);
        return { txHash, status: 'Failed (Reverted)' };
      } else {
        this.logger.warn(
          `Transaction received, but status is unknown: ${txHash}`,
        );
        return { txHash, status: 'Pending/Unknown' };
      }
    } catch (error) {
      this.logger.error(
        `Failed to broadcast or monitor transaction: ${error.message}`,
      );

      throw new InternalServerErrorException(
        'Failed to submit transaction to the network. Check network connection or transaction details.',
      );
    }
  }
}
