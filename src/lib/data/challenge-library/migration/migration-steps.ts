import { migrateVersion011 } from './v0_1_1';
import { migrateVersion020 } from './v0_2_0';
import { migrateVersion1 } from './v1';

const migrationSteps: readonly Readonly<{
	source: number | string;
	target: number | string;
	migrate: (value: unknown) => unknown;
}>[] = [
	{ source: 1, target: '0.1.1', migrate: migrateVersion1 },
	{ source: '0.1.1', target: '0.2.0', migrate: migrateVersion011 },
	{ source: '0.2.0', target: '0.2.1', migrate: migrateVersion020 }
];
export { migrationSteps as default };
