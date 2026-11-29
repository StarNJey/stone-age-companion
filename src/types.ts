export type Gender = 'male' | 'female'
export type Emotion = 'neutral' | 'empathetic' | 'curious' | 'happy' | 'thoughtful' | 'serious'
export type Expression = 'neutral' | 'soft_smile' | 'concerned' | 'surprised' | 'warm_smile'
export type Gesture = 'rest' | 'open_palm' | 'gentle_nod' | 'shrug' | 'hand_to_chest' | 'point_horizon' | 'listen'
export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; language?: string }
export type CharacterReply = { text: string; emotion: Emotion; expression: Expression; gesture: Gesture; language?: string; model?: string; safetyLevel?: 0 | 1 | 2 | 3; safetyType?: 'none' | 'self_harm' | 'other_harm'; safetyFallback?: boolean }
