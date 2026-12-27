import type { AiProviderKind } from '@/shared/services/ai/ai-providers.service';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

const PROVIDER_ICONS: Record<AiProviderKind, FeatherName> = {
  openai: 'cpu',
  gemini: 'star',
  anthropic: 'aperture',
  openrouter: 'shuffle',
  opencode: 'terminal',
  'opencode-go': 'terminal',
  groq: 'zap',
  ollama: 'hard-drive',
  'openai-compatible': 'server',
};

/**
 * Assets monocromos verificados. Simple Icons / Iconify y LobeHub.
 * Se usan para identificar al proveedor, no para sugerir afiliación.
 */
const PROVIDER_LOGO_URLS: Partial<Record<AiProviderKind, string>> = {
  openai:
    'https://api.iconify.design/simple-icons/openai.svg?color=%2318181b&width=24&height=24',
  gemini:
    'https://api.iconify.design/simple-icons/googlegemini.svg?color=%2318181b&width=24&height=24',
  anthropic:
    'https://api.iconify.design/simple-icons/anthropic.svg?color=%2318181b&width=24&height=24',
  openrouter:
    'https://api.iconify.design/simple-icons/openrouter.svg?color=%2318181b&width=24&height=24',
  opencode:
    'https://api.iconify.design/simple-icons/opencode.svg?color=%2318181b&width=24&height=24',
  'opencode-go':
    'https://api.iconify.design/simple-icons/opencode.svg?color=%2318181b&width=24&height=24',
  groq: 'https://unpkg.com/@lobehub/icons-static-svg@1.107.0/icons/groq.svg',
  ollama:
    'https://api.iconify.design/simple-icons/ollama.svg?color=%2318181b&width=24&height=24',
  'openai-compatible':
    'https://api.iconify.design/lucide/server.svg?color=%2318181b&width=24&height=24',
};

export default function ProviderLogo({
  kind,
  size = 20,
}: {
  kind: AiProviderKind;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const url = PROVIDER_LOGO_URLS[kind];
  if (url && !failed) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size }}
        contentFit="contain"
        cachePolicy="memory-disk"
        accessibilityLabel={`${kind} logo`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <Feather
      name={PROVIDER_ICONS[kind] ?? 'cpu'}
      size={Math.max(12, size - 4)}
      color="#52525b"
    />
  );
}
