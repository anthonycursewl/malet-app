import type { AgentStep } from '@/shared/services/ai/ai.types';

export type { AgentStep };

// Local UI Message type for display
export interface Message {
    id: string;
    text: string;
    isUser: boolean;
    timestamp: Date;
    status?: 'sending' | 'sent' | 'error';
    steps?: AgentStep[];
    isRunning?: boolean;
}

export interface Suggestion {
    id: string;
    text: string;
}
