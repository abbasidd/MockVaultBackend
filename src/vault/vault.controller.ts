import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
  Param,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { VaultService } from './vault.service';
import { Request } from 'express';
import { ethers } from 'ethers';
import { JwtAuthGuard } from 'src/auth/jwt/jwt-auth.guard';

export class DepositDto {
  amount: string;
}

export class SubmitTxDto {
  signedRawTx: string;
}

@ApiTags('Vault')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('vault')
export class VaultController {
  constructor(private readonly vaultService: VaultService) {}

  @Get('allowance')
  @ApiOperation({
    summary:
      'Check the ERC-20 allowance granted by the user to the Vault contract.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the allowance amount in Wei.',
  })
  async getAllowance(@Req() req: Request): Promise<{ allowance: string }> {
    const ownerAddress = req['user'].walletAddress;
    const allowance = await this.vaultService.getAllowance(ownerAddress);

    return { allowance };
  }
  @Post('deposit')
  @ApiOperation({
    summary:
      'Constructs the unsigned transaction for the user to deposit tokens.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the unsigned transaction object.',
  })
  async constructDepositTransaction(
    @Req() req: Request,
    @Body() depositDto: DepositDto,
  ): Promise<ethers.TransactionRequest> {
    const userAddress = req['user'].walletAddress;

    return this.vaultService.constructDepositTransaction(
      userAddress,
      depositDto.amount,
    );
  }

  @Post('submit')
  @ApiOperation({
    summary:
      'Broadcasts a fully signed raw transaction to the network and monitors for confirmation.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns transaction hash and final status (Success/Failed).',
  })
  async submitSignedTransaction(
    @Body() submitTxDto: SubmitTxDto,
  ): Promise<{ txHash: string; status: string }> {
    if (!submitTxDto.signedRawTx) {
      throw new InternalServerErrorException(
        'Signed raw transaction data is required.',
      );
    }
    return this.vaultService.submitSignedTransaction(submitTxDto.signedRawTx);
  }
}
