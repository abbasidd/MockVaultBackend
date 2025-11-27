import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';

class ChallengeDto {
  walletAddress: string;
}

class VerifyDto {
  walletAddress: string;
  signature: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('challenge')
  @ApiOperation({
    summary: 'Generate a unique challenge (nonce) for wallet signing',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the challenge message to be signed.',
  })
  async challenge(
    @Body() challengeDto: ChallengeDto,
  ): Promise<{ message: string }> {
    const message = await this.authService.generateChallenge(
      challengeDto.walletAddress,
    );
    return { message };
  }

  @Post('verify')
  @ApiOperation({
    summary: 'Verify the signature and issue a JWT access token',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns a JWT access token upon successful verification.',
  })
  @ApiResponse({
    status: 401,
    description: 'Signature failed or challenge expired.',
  })
  async verify(@Body() verifyDto: VerifyDto): Promise<{ accessToken: string }> {
    return this.authService.verifySignatureAndCreateSession(
      verifyDto.walletAddress,
      verifyDto.signature,
    );
  }
}
