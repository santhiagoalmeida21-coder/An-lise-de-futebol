import { GoogleGenAI } from "@google/genai";

// Helper to convert File to Base64
export const fileToGenerativePart = async (file: File): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64Data = base64String.split(',')[1];
      resolve({
        inlineData: {
          data: base64Data,
          mimeType: file.type,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const analyzeImages = async (files: File[]) => {
  if (!process.env.API_KEY) {
    throw new Error("Chave de API não configurada.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-2.5-flash";

  const imageParts = await Promise.all(files.map(fileToGenerativePart));

  const prompt = `
    Aja como um analista esportivo profissional e especialista em apostas.
    Analise os prints fornecidos. Eles podem conter estatísticas de partidas, tabelas ou odds.
    
    Por favor, forneça uma análise estruturada contendo EXATAMENTE os seguintes tópicos em Markdown:

    ### 🏆 Competição e Times
    - Identifique a competição e os times envolvidos.
    - Data e Horário (se visível).

    ### 📊 Informações Visíveis
    - Resuma os dados estatísticos cruciais encontrados nos prints (Posse de bola, chutes, ataques perigosos, etc).

    ### 💪 Pontos Fortes e Fracos
    - Análise rápida de cada equipe com base nos dados.

    ### 📈 Tendências da Partida
    - O jogo está aberto? É truncado? Há pressão de um lado?

    ### 🧠 Análise Técnica
    - Sua leitura profissional do cenário.

    ### 🎯 Melhor Palpite
    - Sugira o mercado mais seguro (Ex: Over gols, Vitória Time A, Ambas Marcam).

    ### 📝 Resumo Final
    - Conclusão rápida para tomada de decisão.

    Se os prints não forem claros ou não forem sobre esportes, informe o usuário polidamente.
  `;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [...imageParts, { text: prompt }],
      },
    });
    
    return response.text;
  } catch (error) {
    console.error("Erro na análise Gemini:", error);
    throw new Error("Falha ao analisar as imagens. Tente novamente.");
  }
};
