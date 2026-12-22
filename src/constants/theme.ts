import palette from './forma.json';

export const Colors = {
    ...palette,
    primary: palette.brand,
    ai: palette.brand,
    danger: palette.negative,
    warning: '#965300',
    success: palette.positive,
    textPrimary: palette.ink,
    textSecondary: palette.muted,
    textMuted: palette.muted,
    background: palette.canvas,
    card: palette.surface,
    cardElevated: palette.surface,
    border: palette.line,
    borderSubtle: palette.soft,
    rpe: { low: palette.positive, medium: '#965300', high: palette.negative },
} as const;

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const Radius = { sm: 8, md: 12, lg: 16, xl: 22, full: 9999 } as const;
