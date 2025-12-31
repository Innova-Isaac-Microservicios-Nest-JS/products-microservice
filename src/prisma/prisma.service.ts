import { Injectable, Logger } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

@Injectable()
export class PrismaService extends PrismaClient /* implements OnModuleInit */ {
  private readonly logger = new Logger('Products Database');

  constructor() {
    try {
      // console.log('DATABASE_URL runtime:', process.env.DATABASE_URL);
      const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
      });
      const adapter = new PrismaPg(pool);
      super({ adapter });
      this.logger.log('Connected to Products Database');
    } catch (error) {
      super();
      this.logger.error('Failed to connect to Products Database', error);
    }
  }

  //   async onModuleInit() {
  //     try {
  //       await this.$connect();
  //       this.logger.log('Connected to Products Database');
  //     } catch (error) {
  //       this.logger.error('Failed to connect to Products Database', error);
  //     }
  //   }
}
