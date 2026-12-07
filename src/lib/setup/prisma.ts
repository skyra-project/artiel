import { PrismaClient } from '@prisma/client';
import type {} from '@sapphire/pieces';
import { container } from '@skyra/http-framework';

container.prisma = new PrismaClient();

declare module '@sapphire/pieces' {
	interface Container {
		prisma: PrismaClient;
	}
}
