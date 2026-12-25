import { Globe, Instagram, Youtube } from 'lucide-react';
import type { FormVideoPlatform } from '../../types/gym';

export const PLATFORM_ICON = { YOUTUBE: Youtube, INSTAGRAM: Instagram, OTHER: Globe } as const;
export const PLATFORM_LABEL: Record<FormVideoPlatform, string> = { YOUTUBE: 'YouTube', INSTAGRAM: 'Instagram', OTHER: 'Link' };
