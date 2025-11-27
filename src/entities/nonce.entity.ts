import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity()
export class Nonce {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  walletAddress: string;

  @Column()
  value: string;

  @Column()
  expiresAt: Date;

  @OneToOne(() => User, (user) => user.nonce)
  @JoinColumn({
    name: 'walletAddress',
    referencedColumnName: 'walletAddress',
  })
  user: User;
}
