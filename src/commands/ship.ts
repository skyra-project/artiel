import { bold } from '@discordjs/builders';
import type { RawFile } from '@discordjs/rest';
import { Result, err, ok } from '@sapphire/result';
import { Command, RegisterCommand, type TransformedArguments } from '@skyra/http-framework';
import { applyLocalizedBuilder, createSelectMenuChoiceName, getSupportedLanguageT, getSupportedUserLanguageT } from '@skyra/http-framework-i18n';
import { isAbortError } from '@skyra/safe-fetch';
import { Canvas, Image, Path2D, filter, loadImage } from 'canvas-constructor/napi-rs';
import { ApplicationIntegrationType, InteractionContextType, MessageFlags, type APIUser } from 'discord-api-types/v10';
import { getAvatar, getTag } from '#lib/utilities/discord';

@RegisterCommand((builder) =>
	applyLocalizedBuilder(builder, 'commands/ship:name', 'commands/ship:description') //
		.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
		.setContexts(InteractionContextType.Guild, InteractionContextType.PrivateChannel)
		.addUserOption((builder) => applyLocalizedBuilder(builder, 'commands/ship:optionsTarget').setRequired(true))
		.addUserOption((builder) => applyLocalizedBuilder(builder, 'commands/ship:optionsAuthor'))
		.addStringOption((builder) =>
			applyLocalizedBuilder(builder, 'commands/ship:optionsTheme').addChoices(
				createSelectMenuChoiceName('commands/ship:themeLight', { value: 'light' }),
				createSelectMenuChoiceName('commands/ship:themeDark', { value: 'dark' }),
				createSelectMenuChoiceName('commands/ship:themeTransPride', { value: 'trans-pride' }),
				createSelectMenuChoiceName('commands/ship:themeNonBinaryPride', { value: 'non-binary' })
			)
		)
)
export class UserCommand extends Command {
	private heartFill: Path2D = null!;
	private heartBorder: Path2D = null!;

	public override async chatInputRun(interaction: Command.ChatInputInteraction, options: Options) {
		const author = options.author?.user ?? interaction.user;
		const target = options.target.user;
		const result = await this.loadAvatars(author, target);
		return result.match({
			ok: (avatars) => this.handleOk(interaction, author, target, avatars, options.theme ?? 'dark'),
			err: (error) => this.handleErr(interaction, error)
		});
	}

	public override onLoad() {
		super.onLoad();

		this.heartBorder = this.generateHeart(140, 30, 80, 80);
		this.heartFill = this.generateHeart(146, 36, 68, 68);
	}

	private async handleOk(interaction: Command.ChatInputInteraction, author: APIUser, target: APIUser, avatars: Avatars, theme: Theme) {
		const response = await interaction.defer().unwrap();

		const colors = UserCommand.Themes[theme];
		const name = this.generateName(author.username, target.username);
		const canvas = new Canvas(360, 140)
			// Background
			.setColor(colors.background)
			.setFilter(filter('drop-shadow', '0px', '0px', '10px', '#1c1917'))
			.printRoundedRectangle(10, 10, 340, 120, 20)
			.resetFilters()

			// Heart
			.setColor(colors.heartBorder)
			.fill(this.heartBorder)
			.setColor(colors.heart)
			.fill(this.heartFill)

			// Avatars
			.process((canvas) => {
				if (colors.avatar) {
					canvas
						.setColor(colors.avatar) //
						.printRoundedRectangle(20, 20, 100, 100, 25)
						.printRoundedRectangle(240, 20, 100, 100, 25);
				}
			})
			.printRoundedImage(avatars[0], 25, 25, 90, 90, 20)
			.printRoundedImage(avatars[1], 245, 25, 90, 90, 20);

		const authorTag = getTag(author);
		const targetTag = getTag(target);
		const file = { name: 'ship.png', data: await canvas.pngAsync(), contentType: 'image/png' } satisfies RawFile;
		const t = getSupportedLanguageT(interaction);
		return response.update({
			files: [file],
			attachments: [{ id: '0', description: t('commands/ship:altText', { author: authorTag, target: targetTag, name }) }],
			content: t('commands/ship:content', { author: bold(authorTag), target: bold(targetTag), name: bold(name) }),
			allowed_mentions: { roles: [], users: [] }
		});
	}

	private handleErr(interaction: Command.ChatInputInteraction, error: Error) {
		if (isAbortError(error)) {
			const content = getSupportedUserLanguageT(interaction)('commands/ship:abortError');
			return interaction.reply({ content, flags: MessageFlags.Ephemeral });
		}

		this.container.logger.error('[SHIP]', error);
		const content = getSupportedUserLanguageT(interaction)('commands/ship:unknownError');
		return interaction.reply({ content, flags: MessageFlags.Ephemeral });
	}

	private async loadAvatars(author: APIUser, target: APIUser): Promise<Result<Avatars, Error>> {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 2000);

		try {
			const avatars = await Promise.all([
				loadImage(getAvatar(author), { requestOptions: { signal: controller.signal } }), //
				loadImage(getAvatar(target), { requestOptions: { signal: controller.signal } })
			]);
			clearTimeout(timer);
			return ok(avatars);
		} catch (error) {
			return err(error as Error);
		}
	}

	private generateName(author: string, target: string) {
		const charactersAuthor = [...author];
		const charactersTarget = [...target];

		const sliceA = charactersAuthor.slice(0, Math.min(charactersAuthor.length, charactersAuthor.length * Math.random() * 0.8 + 2));
		const sliceB = charactersTarget.slice(-Math.min(charactersTarget.length, charactersTarget.length * Math.random() * 0.8 + 2));
		return sliceA.concat(sliceB).join('');
	}

	private generateHeart(x: number, y: number, width: number, height: number) {
		// Reference: https://andbin.dev/java/drawing-heart-shape-java2d
		const beX = x + width / 2; // bottom endpoint X
		const beY = y + height; //    bottom endpoint Y

		const c1DX = width * 0.968; //  delta X of control point 1
		const c1DY = height * 0.672; // delta Y of control point 1
		const c2DX = width * 0.281; //  delta X of control point 2
		const c2DY = height * 1.295; // delta Y of control point 2
		const teDY = height * 0.85; //  delta Y of top endpoint

		const path = new Path2D();
		path.moveTo(beX, beY);
		// Left side of heart:
		path.bezierCurveTo(
			beX - c1DX, // control point 1
			beY - c1DY,
			beX - c2DX, // control point 2
			beY - c2DY,
			beX, //        top endpoint
			beY - teDY
		);
		// Right side of heart:
		path.bezierCurveTo(
			beX + c2DX, // control point 2
			beY - c2DY,
			beX + c1DX, // control point 1
			beY - c1DY,
			beX, // bottom endpoint
			beY
		);

		return path;
	}

	private static readonly Themes = {
		light: { avatar: null, background: '#f5f5f4', heart: '#dc2626', heartBorder: '#fca5a5' },
		dark: { avatar: null, background: '#1c1917', heart: '#e11d48', heartBorder: '#fb7185' },
		'trans-pride': { avatar: '#f5f5f4', background: '#5bcffa', heart: '#f5abb9', heartBorder: '#f5f5f4' },
		'non-binary': { avatar: '#e9e9e7', background: '#2b262c', heart: '#9c69ac', heartBorder: '#e5c30a' }
	} satisfies Record<Theme, { avatar: string | null; background: string; heart: string; heartBorder: string }>;
}

type Avatars = [author: Image, target: Image];

interface Options {
	target: TransformedArguments.User;
	author?: TransformedArguments.User;
	theme?: Theme;
}

type Theme = 'light' | 'dark' | 'trans-pride' | 'non-binary';
