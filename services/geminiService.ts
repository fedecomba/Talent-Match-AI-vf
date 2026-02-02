import { GoogleGenAI } from "@google/genai";

/**
 * Retrieves the Gemini API key from the appropriate environment variable.
 * It first checks for Vite's `VITE_API_KEY` (used in production/Vercel)
 * and then falls back to `API_KEY` (used for local development).
 * This ensures the application works seamlessly in both environments.
 * @returns The API key string, or undefined if not found.
 */
function getApiKey(): string | undefined {
  // In a Vite environment (like a Vercel deployment), variables are on import.meta.env
  // Use a type assertion to prevent TypeScript errors in environments where Vite types are not loaded.
  if (import.meta && (import.meta as any).env) {
    const viteKey = (import.meta as any).env.VITE_API_KEY;
    if (viteKey) return viteKey;
  }
  
  // In a Node.js-like development environment, it might be on process.env
  if (typeof process !== 'undefined' && (process as any).env) {
    const processKey = (process.env as any).API_KEY;
    if (processKey) return processKey;
  }

  return undefined;
}

const API_KEY = getApiKey();

let ai: GoogleGenAI | undefined;
export let isApiKeyConfigured = false;
export const apiKeyError = "La clave API de Gemini no está configurada. Por favor, configura la variable de entorno API_KEY en desarrollo o VITE_API_KEY en tu proveedor de hosting (ej. Vercel).";

if (API_KEY) {
  ai = new GoogleGenAI({ apiKey: API_KEY });
  isApiKeyConfigured = true;
} else {
  console.warn("La variable de entorno de la API de Gemini (VITE_API_KEY o API_KEY) no está configurada. La aplicación se renderizará, pero las llamadas a la API fallarán.");
}


// Helper function to centralize Gemini API calls
const callGemini = async (model, prompt, maxOutputTokens, thinkingBudget) => {
    if (!ai || !isApiKeyConfigured) {
        throw new Error(apiKeyError);
    }
    try {
        const response = await ai.models.generateContent({
            model,
            contents: typeof prompt === 'string' ? prompt : { parts: prompt.parts },
            config: {
                maxOutputTokens,
                thinkingConfig: { thinkingBudget },
            },
        });
        return response.text;
    } catch (error) {
        console.error(`Error llamando a la API de Gemini con el modelo ${model}:`, error);
        throw new Error(`No se pudo obtener una respuesta del modelo ${model}.`);
    }
};


const fileToGenerativePart = async (file) => {
    const base64EncodedDataPromise = new Promise((resolve) => {
      const reader = new FileReader();
      // Fix: Add type assertion to treat reader.result as a string.
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    });
    return {
      inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
    };
};

export const extractTextFromPdf = async (file) => {
    const pdfPart = await fileToGenerativePart(file);
    const prompt = "Extrae todo el texto del siguiente documento PDF. Devuelve únicamente el texto extraído, sin ningún formato, encabezado o comentario adicional.";
    return callGemini('gemini-2.5-flash', { parts: [{ text: prompt }, pdfPart] }, 4096, 1024);
};

export const extractCandidateNameFromCv = async (cvFile) => {
    try {
        const cvPart = await fileToGenerativePart(cvFile);
        const prompt = "Del siguiente CV, extrae únicamente el nombre completo del candidato. No incluyas ninguna otra palabra, etiqueta o formato. Solo el nombre.";
        return await callGemini('gemini-2.5-flash', { parts: [{ text: prompt }, cvPart] }, 64, 128);
    } catch (error) {
        console.error("Error extrayendo el nombre del candidato:", error);
        return ""; // Return empty string on failure, so it doesn't break the UI
    }
};


export const analyzeCv = async (
    jobDescription,
    cvFile
) => {
    const cvPart = await fileToGenerativePart(cvFile);
    const prompt = `
**ROL Y OBJETIVO DEL AGENTE:**
Eres un reclutador experto analizando un CV para una posición específica. Tu tarea es evaluar el CV adjunto contra la descripción del puesto (JD) proporcionada y generar un análisis conciso.

**DESCRIPCIÓN DEL PUESTO (JD):**
\`\`\`
${jobDescription}
\`\`\`

**TAREA:**
Basado en el CV adjunto y la JD, genera un bloque de texto que contenga ÚNICAMENTE las siguientes TRES secciones:

1.  **Puntuación de Coincidencia:** [Proporciona una puntuación de 0 a 100 y una breve justificación de por qué el candidato encaja (o no) con la JD.]
2.  **Áreas de Riesgo/Déficit:** [Enumera 2-3 puntos clave donde el candidato no cumple con los requisitos de la JD o donde su experiencia parece débil.]
3.  **Habilidades Clave Detectadas:** [Extrae de 5 a 7 habilidades clave del CV que sean más relevantes para la JD. Devuélvelas como una lista separada por comas. Ejemplo: React, Liderazgo de Equipos, Python, Metodologías Ágiles, SQL]

**FORMATO DE SALIDA:**
El resultado debe ser un bloque de texto plano, listo para ser usado en un informe posterior. No incluyas saludos ni texto introductorio.

**INICIAR ANÁLISIS.**
`;
    return callGemini('gemini-2.5-flash', { parts: [{ text: prompt }, cvPart] }, 2048, 512);
};

const buildSingleCandidatePrompt = (jd, candidate) => {
  return `
**ROL Y OBJETIVO DEL AGENTE:**
Eres un Director de RRHH encargado de entregar un informe de evaluación sobre un único candidato. Tu trabajo es analizar los resultados de su evaluación para un puesto específico y generar un informe detallado con un veredicto claro.

**ENTRADAS:**
1.  **DESCRIPCIÓN DEL PUESTO (JD):**
    \`\`\`
    ${jd}
    \`\`\`
2.  **ANÁLISIS DEL CANDIDATO: ${candidate.name}**
    \`\`\`
    ${candidate.analysis}
    \`\`\`

**FORMATO DE SALIDA ESTRICTO: INFORME DE EVALUACIÓN INDIVIDUAL**

**1. TÍTULO DEL INFORME:**
Informe de Evaluación: ${candidate.name} para [Extraer título del puesto de la JD].

---

**2. RESUMEN EJECUTIVO Y VEREDICTO:**
[Escribe un párrafo de 2-3 frases resumiendo la idoneidad general del candidato. Inmediatamente después del párrafo, genera la siguiente tabla OBLIGATORIAMENTE.]

| Criterio | Evaluación |
| :--- | :--- |
| Candidato | ${candidate.name} |
| Puntuación General | [Puntuación extraída del análisis] |
| Años de Exp. Relevante | [Estima los años de experiencia relevante basándote en el CV] |
| Veredicto Final | [Elige UNA de estas tres opciones exactas: PROCEDER A ENTREVISTA, REVISAR CON ATENCIÓN, RECHAZAR] |
| Habilidades Clave | [Extrae la lista de la sección "Habilidades Clave Detectadas" del análisis y colócala aquí, envuelta en el siguiente marcador: [TAGS:habilidad1, habilidad2, habilidad3]] |

---

**3. ANÁLISIS DETALLADO: FORTALEZAS Y RIESGOS:**
[Crea una tabla que resuma las fortalezas y riesgos clave del candidato.]

| Fortalezas Clave | Áreas de Riesgo / Déficit |
| :--- | :--- |
| [Enumera aquí 2-3 fortalezas principales en formato de lista de viñetas. Por ejemplo: * Fortaleza 1 * Fortaleza 2] | [Enumera aquí 2-3 riesgos principales en formato de lista de viñetas. Por ejemplo: * Riesgo 1 * Riesgo 2] |

---

**4. SIGUIENTE PASO SUGERIDO:**
Basado en el veredicto, el siguiente paso recomendado es:
*   **Para ${candidate.name}:** [Escribe una frase clara indicando el siguiente paso. SI Y SOLO SI el veredicto fue 'PROCEDER A ENTREVISTA', añade el marcador de posición [ACTION:GENERATE_INTERVIEW:${candidate.name}] después de la frase.]

**INICIAR INFORME FINAL.**
`;
}

export const generateSingleCandidateReport = async (
    jobDescription,
    candidate
) => {
    const prompt = buildSingleCandidatePrompt(jobDescription, candidate);
    return callGemini('gemini-2.5-flash', prompt, 8192, 2048);
};


const buildPrompt = (jd, candidates) => {
    const candidateNames = candidates.map(c => c.name).join(', ');

    const dynamicAnalysisSections = candidates.map((c, index) => `
${index + 2}.  **ANÁLISIS DEL CANDIDATO: ${c.name}**
    \`\`\`
    ${c.analysis}
    \`\`\`
    `).join('\n');

    const tableHeader = `| Criterio de Comparación | ${candidates.map(c => c.name).join(' | ')} |`;
    const tableDivider = `| :--- | ${candidates.map(() => ':---').join(' | ')} |`;
    const tableBody = `| **Puntuación General** | ${candidates.map(c => `[Puntuación para ${c.name}]`).join(' | ')} |
| **Fortaleza Clave (Destacada)** | ${candidates.map(c => `[Mejor fortaleza extraída del análisis de ${c.name}]`).join(' | ')} |
| **Riesgo Principal (Déficit)** | ${candidates.map(c => `[Área de riesgo o déficit más crítica para ${c.name}]`).join(' | ')} |
| **Años de Exp. Relevante** | ${candidates.map(c => `[Valor de experiencia encontrado para ${c.name}]`).join(' | ')} |
| **Guion de Entrevista** | ${candidates.map(c => `[ACTION:GENERATE_INTERVIEW:${c.name}]`).join(' | ')} |`;

    return `
**ROL Y OBJETIVO DEL AGENTE:**
Eres un Director de RRHH que debe entregar un informe ejecutivo final. Tu tarea es analizar los resultados de la evaluación individual de ${candidates.length} candidatos (${candidateNames}) para el mismo puesto. Debes sintetizar esta información y generar una comparación objetiva y un ranking de recomendación.

**ENTRADAS:**
1.  **DESCRIPCIÓN DEL PUESTO (JD):**
    \`\`\`
    ${jd}
    \`\`\`
${dynamicAnalysisSections}

**FORMATO DE SALIDA ESTRICTO: INFORME COMPARATIVO**
**IMPORTANTE: En todo el informe, utiliza los nombres reales de los candidatos (${candidateNames}) en lugar de referencias genéricas.**

**0. VEREDICTO EJECUTIVO:**
[Identifica al candidato clasificado como 1º en la tabla de ranking. Resume la razón principal de su recomendación en una sola frase concisa. Devuelve esta información ÚNICAMENTE en el siguiente formato JSON, sin texto adicional antes o después: {"candidato": "[Nombre del Candidato 1º]", "justificacion": "[Justificación concisa]"}]

---

**1. TÍTULO DEL INFORME:**
Informe Comparativo de Candidatos (${candidateNames}) para [Extraer título del puesto de la JD].

---

**2. RANKING DE CANDIDATOS Y RECOMENDACIÓN FINAL:**
[Crea una tabla de ranking para **todos** los candidatos, del primero al último. La recomendación debe ser: PROCEDER A ENTREVISTA, REVISAR CON ATENCIÓN, o RECHAZAR.]

| Rango | Candidato | Puntuación General | Recomendación | Justificación del Ranking |
| :--- | :--- | :--- | :--- | :--- |
| 1º | [Nombre Candidato] | [Puntuación] | [Recomendación] | [Razón principal de su superioridad] |
${candidates.length > 1 ? `| 2º | [Nombre Candidato] | [Puntuación] | [Recomendación] | [Razón de su posicionamiento] |` : ''}
${candidates.length > 2 ? `| ... | [Siguientes candidatos] | ... | ... | ... |` : ''}

---

**3. TABLA COMPARATIVA DE RIESGOS Y FORTALEZAS:**
[Compara las debilidades y fortalezas clave de los candidatos en relación con la JD.]

${tableHeader}
${tableDivider}
${tableBody}

---

**4. COMPARATIVA DE HABILIDADES CLAVE:**
[Crea una tabla que muestre las habilidades clave de cada candidato. Extrae las habilidades de la sección "Habilidades Clave Detectadas" de su análisis individual y envuélvelas en el marcador [TAGS:...] para cada candidato.]

| Candidato | Habilidades Clave |
| :--- | :--- |
${candidates.map(c => `| ${c.name} | [Extrae la lista de "Habilidades Clave Detectadas" para ${c.name} y colócala aquí, envuelta en el marcador: [TAGS:habilidad1, habilidad2]] |`).join('\n')}

---

**5. SIGUIENTE PASO SUGERIDO PARA EL MEJOR CANDIDATO:**
[Indica el siguiente paso a tomar para el candidato en 1er lugar (ej., "Enviar prueba técnica", "Agendar entrevista de encaje cultural"). No generes el guion de entrevista aquí.]

**INICIAR SÍNTESIS E INFORME FINAL.**
`;
}


export const generateComparativeReport = async (
    jobDescription,
    candidates
) => {
    const prompt = buildPrompt(jobDescription, candidates);
    return callGemini('gemini-2.5-flash', prompt, 8192, 2048);
};


export const generateInterviewQuestions = async (
    jobDescription,
    candidate
) => {
    const prompt = `
**ROL Y OBJETIVO DEL AGENTE:**
Eres un Hiring Manager senior y un entrevistador experto. Tu tarea es crear un guion de entrevista estructurado y personalizado para un candidato específico y preseleccionado.

**CONTEXTO:**
*   **Posición:** Detallada en la Descripción del Puesto (JD) a continuación.
*   **Candidato a entrevistar:** ${candidate.name}
*   **Análisis Previo del CV del Candidato:**
    \`\`\`
    ${candidate.analysis}
    \`\`\`
*   **Descripción del Puesto (JD):**
    \`\`\`
    ${jobDescription}
    \`\`\`

**TAREA:**
Crea un guion de entrevista para ${candidate.name}. El guion debe estar diseñado para validar sus fortalezas y explorar a fondo las áreas de riesgo identificadas.

**FORMATO DE SALIDA ESTRICTO (MARKDOWN):**
Usa encabezados y listas para estructurar el guion. Incluye las siguientes secciones:

*   **1. Preguntas para Romper el Hielo (2-3 preguntas):**
    *   [Preguntas generales para que el candidato se sienta cómodo.]

*   **2. Preguntas de Experiencia y Técnicas (3-4 preguntas):**
    *   [Preguntas específicas para validar las fortalezas mencionadas en el análisis del CV y alinearlas con los requisitos clave de la JD. Por ejemplo: "Veo que tienes experiencia en X. Cuéntame sobre un proyecto donde aplicaste esa habilidad para lograr Y."]

*   **3. Preguntas Conductuales (Método STAR) (2-3 preguntas):**
    *   [Preguntas que inviten al candidato a describir situaciones pasadas. Por ejemplo: "Háblame de alguna vez que tuviste que manejar un conflicto en tu equipo."]

*   **4. Preguntas para Sondear Áreas de Riesgo (2-3 preguntas):**
    *   [Basado en las 'Áreas de Riesgo/Déficit' del análisis, formula preguntas para entender mejor esas debilidades. Sé sutil. Por ejemplo, si el riesgo es "poca experiencia en gestión de proyectos", podrías preguntar: "En este rol, a veces hay que liderar pequeños proyectos de principio a fin. ¿Cuál es tu experiencia en esa área y cómo te organizarías?"]

*   **5. Preguntas de Cierre:**
    *   [Pregunta estándar para que el candidato haga sus propias preguntas.]

**INICIAR GUION DE ENTREVISTA.**
`;
    return callGemini('gemini-2.5-flash', prompt, 8192, 2048);
};

export const askFollowUpQuestion = async (
    jobDescription,
    candidatesAnalyses,
    chatHistory,
    newUserQuestion
) => {
    const analysisContext = candidatesAnalyses.map(c => 
        `### Análisis de ${c.name} ###\n${c.analysis}\n`
    ).join('\n---\n');

    const historyContext = chatHistory.map(turn => 
        `${turn.role === 'user' ? 'USUARIO' : 'ASISTENTE'}: ${turn.text}`
    ).join('\n');

    const prompt = `
**ROL Y OBJETIVO DEL AGENTE:**
Eres un asistente de RRHH inteligente. Tu tarea es responder preguntas de seguimiento sobre un informe de candidatos que ya ha sido generado. Debes basar tus respuestas ESTRICTAMENTE en el contexto proporcionado.

**CONTEXTO PROPORCIONADO:**

1.  **DESCRIPCIÓN ORIGINAL DEL PUESTO (JD):**
    \`\`\`
    ${jobDescription}
    \`\`\`

2.  **ANÁLISIS INDIVIDUALES DE CVs:**
    \`\`\`
    ${analysisContext}
    \`\`\`

3.  **HISTORIAL DE CONVERSACIÓN PREVIO:**
    \`\`\`
    ${historyContext}
    \`\`\`

**NUEVA PREGUNTA DEL USUARIO:**
${newUserQuestion}

**TAREA:**
Responde a la "NUEVA PREGUNTA DEL USUARIO" de forma concisa y directa, utilizando únicamente la información del contexto (JD y análisis de CVs). No inventes información. Si no puedes responder con los datos proporcionados, indícalo amablemente.
`;

    return callGemini('gemini-2.5-flash', prompt, 2048, 512);
};