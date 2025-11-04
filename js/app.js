/**
 * Seguridad:
 * - La API key ya no está incrustada directamente en el código.
 * - Se obtiene dinámicamente desde un endpoint remoto.
 * - Esto evita exponer la clave directamente en el frontend.
 */

// Función para obtener la API key desde MockAPI
async function getApiKey() {
  try {
    const response = await fetch("https://690a3d8e1a446bb9cc21ea4a.mockapi.io/apiKeyOpenAI");
    if (!response.ok) throw new Error("No se pudo obtener la API key");
    const data = await response.json();

    // Si la API devuelve un array, toma el primer elemento
    const apiKey = Array.isArray(data) ? data[0]?.apiKey : data.apiKey;
    if (!apiKey) throw new Error("El JSON no contiene 'apiKey' en el formato esperado");

    return apiKey;
  } catch (error) {
    console.error("Error al obtener la API key:", error);
    throw new Error("No se pudo obtener la API key desde el servidor.");
  }
}

// Referencias a elementos del DOM
const btnEvaluate = document.getElementById("btnEvaluate");
const btnClear = document.getElementById("btnClear");
const operationInput = document.getElementById("operationInput");
const statusMessage = document.getElementById("statusMessage");
const resultValue = document.getElementById("resultValue");
const resultLatex = document.getElementById("resultLatex");

// Evento principal: evaluar operación usando OpenAI
btnEvaluate.addEventListener("click", async () => {
  const operation = operationInput.value.trim();

  // 1) Validación básica de entrada
  if (!operation) {
    statusMessage.textContent = "Escribe una operación primero.";
    statusMessage.classList.remove("text-muted");
    statusMessage.classList.add("text-danger");
    return;
  }

  // 2) Estado visual de "cargando"
  statusMessage.textContent = "Consultando OpenAI...";
  statusMessage.classList.remove("text-danger");
  statusMessage.classList.add("text-muted");

  resultValue.innerHTML = '<span class="text-muted">Calculando…</span>';
  resultLatex.innerHTML = '<span class="text-muted">Calculando…</span>';

  try {
    // 3) Obtener API key dinámica
    const OPENAI_API_KEY = await getApiKey();

    // 4) Llamada a la API de OpenAI
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: `
          Eres una calculadora matemática.
          Debes evaluar la siguiente operación de manera precisa.

          Reglas IMPORTANTES:
          - Responde ÚNICAMENTE un JSON válido.
          - El JSON debe tener exactamente estos campos:
            {
              "resultado": number,
              "latex": string
            }
          - "resultado" es el valor numérico final de la operación.
          - "latex" es una expresión en LaTeX que muestre la operación y el resultado.
          - NO uses bloques de código, NO uses \`\`\`, NO pongas la palabra json.
          - Responde solo el JSON, sin texto adicional.

          Operación: ${operation}
        `,
        temperature: 0,
      }),
    });

    // 5) Manejo de errores HTTP
    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error HTTP:", response.status, errorText);
      throw new Error(`Error HTTP ${response.status}`);
    }

    // 6) Parseo del cuerpo JSON
    const data = await response.json();
    console.log("Respuesta completa de OpenAI:", data);

    // 7) Extraer texto útil
    let rawText = data.output_text;
    if (!rawText && data.output && data.output[0]?.content?.[0]?.text) {
      rawText = data.output[0].content[0].text;
    }

    if (!rawText) {
      throw new Error("No se encontró el texto de salida en la respuesta.");
    }

    console.log("Texto bruto de la IA:", rawText);

    // 8) Limpieza de posibles bloques ```...```
    rawText = rawText.trim();

    if (rawText.startsWith("```")) {
      const firstNewline = rawText.indexOf("\n");
      if (firstNewline !== -1) {
        rawText = rawText.slice(firstNewline + 1);
      }
      if (rawText.endsWith("```")) {
        rawText = rawText.slice(0, -3);
      }
      rawText = rawText.trim();
    }

    // 9) Parsear el JSON de respuesta
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      console.error("No se pudo hacer JSON.parse(rawText):", rawText);
      throw new Error("La IA no regresó un JSON limpio/parseable. Revisa la consola.");
    }

    const { resultado, latex } = parsed;

    if (resultado === undefined || typeof latex !== "string") {
      throw new Error("El JSON no contiene los campos 'resultado' y 'latex' como se esperaba.");
    }

    // 10) Mostrar resultado
    resultValue.textContent = resultado;
    resultLatex.innerHTML = `$$${latex}$$`;

    if (window.MathJax?.typesetPromise) {
      window.MathJax.typesetPromise();
    }

    statusMessage.textContent = "Operación evaluada correctamente.";
    statusMessage.classList.remove("text-danger");
    statusMessage.classList.add("text-success");
  } catch (err) {
    console.error(err);
    statusMessage.textContent = "Ocurrió un error al llamar a la API o parsear el JSON.";
    statusMessage.classList.remove("text-success", "text-muted");
    statusMessage.classList.add("text-danger");
    resultValue.innerHTML = '<span class="text-muted">Sin resultado por error…</span>';
    resultLatex.innerHTML = '<span class="text-muted">Sin resultado por error…</span>';
  }
});

// Botón "Limpiar"
btnClear.addEventListener("click", () => {
  operationInput.value = "";
  statusMessage.textContent = "";
  resultValue.innerHTML = '<span class="text-muted">Sin resultado aún…</span>';
  resultLatex.innerHTML = '<span class="text-muted">Sin resultado aún…</span>';
});
