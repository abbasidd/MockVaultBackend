import { 
  Entity, 
  PrimaryGeneratedColumn, 
  Column, 
  CreateDateColumn, 
  UpdateDateColumn,
  ManyToOne, // 👈 New import
  JoinColumn, // 👈 New import
} from 'typeorm';
import { User } from './user.entity'; // Must import related entity

@Entity()
export class Portfolio {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // The Foreign Key column (must match the column used in @JoinColumn)
  @Column({ name: 'user_id' })
  userId: string;

  // The address of the token held (e.g., MockDAI address)
  @Column({ name: 'token_address' })
  tokenAddress: string;

  // The total amount deposited by the user for this token (in Wei/BigInt string)
  @Column({ type: 'varchar', default: '0' })
  balance: string;

  // Ensure only one entry exists per user/token pair
  @Column({ unique: true, name: 'unique_user_token', type: 'varchar' })
  uniqueUserToken: string; 

  // --- Relation ---

  // M-to-1: Many Portfolios belong to one User
  @ManyToOne(() => User, (user) => user.portfolios)
  @JoinColumn({ name: 'user_id' }) // Explicitly map to the existing 'user_id' column
  user: User; // The User entity object

  // --- Timestamps ---
  @CreateDateColumn()    
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })    
  updated_at: Date;
}