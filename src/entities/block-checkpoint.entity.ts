import { Entity, Column, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity()
export class BlockCheckpoint {
  @PrimaryColumn({ type: 'varchar' })
  key: string; // e.g., 'vault_deposit_listener'

  @Column({ type: 'int', default: 0 })
  lastBlockNumber: number;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}
