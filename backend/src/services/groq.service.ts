import Groq from 'groq-sdk';

let groqClient: Groq | null = null;

/**
 * Initializes the Groq client.
 */
function getGroq(): Groq {
  if (groqClient) return groqClient;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not defined in environment variables.');
  }

  groqClient = new Groq({ apiKey });
  return groqClient;
}

export const GroqService = {
  /**
   * Run chat completion with Groq LLM.
   * @param messages List of role-content chat messages
   * @param model Groq model identifier
   */
  async chatCompletion(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    model: string = 'llama-3.3-70b-versatile' // standard fast Groq 70b model
  ): Promise<string> {
    const groq = getGroq();

    try {
      const response = await groq.chat.completions.create({
        messages: messages as any[],
        model,
        temperature: 0.2, // low temperature for precise RAG outputs
        max_tokens: 1500
      });

      return response.choices[0]?.message?.content || '';
    } catch (error: any) {
      console.warn(`Groq primary model ${model} failed, trying fallback model...`, error.message || error);
      try {
        const response = await groq.chat.completions.create({
          messages: messages as any[],
          model: 'llama-3.1-8b-instant',
          temperature: 0.2,
          max_tokens: 1500
        });
        return response.choices[0]?.message?.content || '';
      } catch (fallbackError: any) {
        console.error('Fallback model failed too:', fallbackError.message || fallbackError);
        throw new Error(`Groq API call failed: ${error.message || 'unknown error'}`);
      }
    }
  }
};
