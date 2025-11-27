import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1764264991686 implements MigrationInterface {
    name = 'Init1764264991686'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "nonce" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "walletAddress" character varying NOT NULL, "value" character varying NOT NULL, "expiresAt" TIMESTAMP NOT NULL, CONSTRAINT "UQ_901d772652439f8ae5dfb9523fb" UNIQUE ("walletAddress"), CONSTRAINT "REL_901d772652439f8ae5dfb9523f" UNIQUE ("walletAddress"), CONSTRAINT "PK_16620962f69fc3620001801e275" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "user" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "wallet_address" character varying NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_ac2af862c8540eccb210b293107" UNIQUE ("wallet_address"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "portfolio" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "token_address" character varying NOT NULL, "balance" character varying NOT NULL DEFAULT '0', "unique_user_token" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_791a4347c8390221addafbcd995" UNIQUE ("unique_user_token"), CONSTRAINT "PK_6936bb92ca4b7cda0ff28794e48" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "block_checkpoint" ("key" character varying NOT NULL, "lastBlockNumber" integer NOT NULL DEFAULT '0', "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_eb74fe0e252e13258e6200f9da6" PRIMARY KEY ("key"))`);
        await queryRunner.query(`ALTER TABLE "nonce" ADD CONSTRAINT "FK_901d772652439f8ae5dfb9523fb" FOREIGN KEY ("walletAddress") REFERENCES "user"("wallet_address") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "portfolio" ADD CONSTRAINT "FK_89055af4a272bb99a3d3ed2f247" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "portfolio" DROP CONSTRAINT "FK_89055af4a272bb99a3d3ed2f247"`);
        await queryRunner.query(`ALTER TABLE "nonce" DROP CONSTRAINT "FK_901d772652439f8ae5dfb9523fb"`);
        await queryRunner.query(`DROP TABLE "block_checkpoint"`);
        await queryRunner.query(`DROP TABLE "portfolio"`);
        await queryRunner.query(`DROP TABLE "user"`);
        await queryRunner.query(`DROP TABLE "nonce"`);
    }

}
