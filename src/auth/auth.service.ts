import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { Wallet, verifyMessage } from 'ethers';
import { User } from '../entities/user.entity';
import { Nonce } from '../entities/nonce.entity';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Nonce)
    private noncesRepository: Repository<Nonce>,
    private jwtService: JwtService,
  ) {}

  async generateChallenge(walletAddress: string): Promise<string> {
    const nonceValue = Wallet.createRandom().address.substring(2);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    let nonceRecord = await this.noncesRepository.findOneBy({ walletAddress });

    if (nonceRecord) {
      nonceRecord.value = nonceValue;
      nonceRecord.expiresAt = expiresAt;
    } else {
      nonceRecord = this.noncesRepository.create({
        walletAddress,
        value: nonceValue,
        expiresAt,
      });
    }

    await this.noncesRepository.save(nonceRecord);

    const message = `Please sign this message to confirm your identity. Nonce: ${nonceValue}`;
    this.logger.debug(`Generated challenge for ${walletAddress}: ${message}`);

    return message;
  }

  async verifySignatureAndCreateSession(
    walletAddress: string,
    signature: string,
  ): Promise<{ accessToken: string }> {
    const nonceRecord = await this.noncesRepository.findOneBy({
      walletAddress,
    });

    if (!nonceRecord) {
      this.logger.warn(
        `Verification failed: No challenge found for ${walletAddress}.`,
      );
      throw new UnauthorizedException(
        'Challenge not found. Request a new challenge.',
      );
    }

    if (nonceRecord.expiresAt < new Date()) {
      await this.noncesRepository.delete(nonceRecord.id);
      this.logger.warn(
        `Verification failed: Challenge expired for ${walletAddress}.`,
      );
      throw new UnauthorizedException(
        'Challenge expired. Request a new challenge.',
      );
    }

    const expectedMessage = `Please sign this message to confirm your identity. Nonce: ${nonceRecord.value}`;

    let recoveredAddress: string;
    try {
      recoveredAddress = verifyMessage(expectedMessage, signature);
    } catch (e) {
      this.logger.error(
        `Signature verification failed for ${walletAddress}.`,
        e.stack,
      );
      throw new BadRequestException('Invalid signature format.');
    }

    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      this.logger.warn(
        `Signature verification failed: Recovered address ${recoveredAddress} mismatch with expected ${walletAddress}.`,
      );
      throw new UnauthorizedException(
        'Signature verification failed. Address mismatch.',
      );
    }

    await this.noncesRepository.delete(nonceRecord.id);

    let user = await this.usersRepository.findOneBy({ walletAddress });
    if (!user) {
      user = this.usersRepository.create({ walletAddress });
      await this.usersRepository.save(user);
      this.logger.log(`New user created: ${user.id} (${walletAddress})`);
    }

    const payload = {
      sub: user.id,
      walletAddress: user.walletAddress,
    };

    return {
      accessToken: this.jwtService.sign(payload),
    };
  }
}
