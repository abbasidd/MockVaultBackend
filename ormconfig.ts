import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from the .env file in the root directory
dotenv.config();

// Define the core connection options
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT) || 5432,
  username: process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,

  // Entities location (needed for schema generation)
  entities: [path.join(__dirname, 'src/**/*.entity{.ts,.js}')],

  // Migrations location for compiled files (when running migration:run in production)
  migrations: [path.join(__dirname, 'dist/src/migrations/*{.ts,.js}')], 

  migrationsTableName: "typeorm_migrations",

  // MUST be false when using migrations
  synchronize: false,
};

// Create the DataSource instance
const dataSource = new DataSource(dataSourceOptions);

// Export the DataSource instance as default, which the CLI will now recognize
export default dataSource;