import { GoogleGenerativeAI } from '@google/generative-ai';
import config from '../config.js';
import logger from '../utils/logger.js';

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

const SYSTEM_PROMPT = `You are an AWS infrastructure planning assistant. You must convert natural language requests into structured JSON plans for AWS infrastructure.

CRITICAL RULES:
1. Return ONLY valid JSON, no markdown, no explanations
2. Follow the exact schema provided below
3. Use only the allowed actions
4. Provide realistic cost estimates in USD

ALLOWED ACTIONS:
- create_vpc
- create_subnet
- create_security_group
- create_ec2
- terminate_ec2
- create_rds
- delete_rds
- create_alb

JSON SCHEMA:
{
  "plan_name": "descriptive name",
  "steps": [
    {
      "action": "one of the allowed actions",
      "args": { /* action-specific arguments */ }
    }
  ],
  "cost_estimate_usd": 0.0
}

EXAMPLES:

Example 1 - EC2 Instance:
User: "Create a t3.micro EC2 with Ubuntu 22.04, open ports 22 and 80"
Response:
{
  "plan_name": "Ubuntu EC2 with SSH and HTTP",
  "steps": [
    {
      "action": "create_security_group",
      "args": {
        "group_name": "web-server-sg",
        "description": "Security group for web server",
        "ingress_rules": [
          { "protocol": "tcp", "port": 22, "cidr": "0.0.0.0/0" },
          { "protocol": "tcp", "port": 80, "cidr": "0.0.0.0/0" }
        ]
      }
    },
    {
      "action": "create_ec2",
      "args": {
        "ami": "ami-0f5ee92e2d63afc18",
        "instance_type": "t3.micro",
        "key_name": "my-key",
        "security_group_name": "web-server-sg",
        "tags": { "Name": "Ubuntu-WebServer", "Environment": "dev" }
      }
    }
  ],
  "cost_estimate_usd": 7.50
}

Example 2 - VPC Setup:
User: "Set up a VPC with public and private subnets"
Response:
{
  "plan_name": "VPC with Public and Private Subnets",
  "steps": [
    {
      "action": "create_vpc",
      "args": {
        "cidr_block": "10.0.0.0/16",
        "tags": { "Name": "main-vpc" }
      }
    },
    {
      "action": "create_subnet",
      "args": {
        "vpc_name": "main-vpc",
        "cidr_block": "10.0.1.0/24",
        "availability_zone": "ap-south-1a",
        "map_public_ip": true,
        "tags": { "Name": "public-subnet-1", "Type": "public" }
      }
    },
    {
      "action": "create_subnet",
      "args": {
        "vpc_name": "main-vpc",
        "cidr_block": "10.0.2.0/24",
        "availability_zone": "ap-south-1b",
        "map_public_ip": false,
        "tags": { "Name": "private-subnet-1", "Type": "private" }
      }
    }
  ],
  "cost_estimate_usd": 0.0
}

Now convert the user's request into a valid JSON plan following these examples.`;

export const generatePlan = async (prompt) => {
  try {
    const model = genAI.getGenerativeModel({ 
      model: config.gemini.model,
      generationConfig: {
        temperature: config.gemini.temperature,
        topK: 1,
        topP: 0.95,
      }
    });

    const fullPrompt = `${SYSTEM_PROMPT}\n\nUser Request: ${prompt}\n\nJSON Plan:`;
    
    logger.info('Generating plan with LLM', { prompt });
    
    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    let text = response.text();
    
    // Clean up response - remove markdown code blocks if present
    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    logger.info('LLM response received', { responseLength: text.length });
    
    // Parse JSON
    const planJson = JSON.parse(text);
    
    return {
      success: true,
      plan: planJson,
      model: config.gemini.model
    };
  } catch (error) {
    logger.error('LLM service error:', error);
    
    if (error instanceof SyntaxError) {
      return {
        success: false,
        error: 'Failed to parse LLM response as JSON',
        details: error.message
      };
    }
    
    return {
      success: false,
      error: 'Failed to generate plan',
      details: error.message
    };
  }
};

export default { generatePlan };


// // server/src/services/llmService.js
// import config from '../config.js';
// import logger from '../utils/logger.js';
// import { GoogleGenerativeAI } from '@google/generative-ai';

// /**
//  * LLM service using Google Gemini (via @google/generative-ai).
//  * Returns { success, plan, model, raw } on success
//  * or { success: false, error, details } on failure.
//  *
//  * Notes:
//  * - Ensure GEMINI_API_KEY (or OPENAI_API_KEY) is set in env and available in config.gemini.apiKey
//  * - Keep temperature low in config (0.0 - 0.2) for deterministic JSON output
//  */

// const SYSTEM_PROMPT = `You are an AWS infrastructure planning assistant. You must convert natural language requests into structured JSON plans for AWS infrastructure.

// CRITICAL RULES:
// 1. Return ONLY valid JSON — no markdown, no explanation, no code fences.
// 2. Follow the exact schema shown below.
// 3. Use only the allowed actions.
// 4. Provide a realistic cost_estimate_usd value (a small float).

// ALLOWED ACTIONS:
// - create_vpc
// - create_subnet
// - create_security_group
// - create_ec2
// - terminate_ec2
// - create_rds
// - delete_rds
// - create_alb

// JSON SCHEMA:
// {
//   "plan_name": "descriptive name",
//   "steps": [
//     {
//       "action": "one of the allowed actions",
//       "args": { /* action-specific arguments */ }
//     }
//   ],
//   "cost_estimate_usd": 0.0
// }

// Return exactly one JSON object following the schema above.`;

// /**
//  * Try to extract a JSON object from a text block by finding the first balanced { ... }.
//  * Returns string containing the JSON or null.
//  */
// function extractFirstBalancedJSONObject(text) {
//   if (!text) return null;
//   const start = text.indexOf('{');
//   if (start === -1) return null;

//   let depth = 0;
//   for (let i = start; i < text.length; i++) {
//     const ch = text[i];
//     if (ch === '{') depth++;
//     else if (ch === '}') {
//       depth--;
//       if (depth === 0) {
//         // substring from start to i inclusive
//         return text.slice(start, i + 1);
//       }
//     }
//   }
//   return null;
// }

// /**
//  * Clean LLM text output:
//  * - remove markdown fences ```json ... ``` or ``` ... ```
//  * - trim whitespace
//  */
// function sanitizeLLMText(text) {
//   if (!text || typeof text !== 'string') return '';
//   return text
//     .replace(/```json\s*/gi, '')
//     .replace(/```/g, '')
//     .trim();
// }

// /**
//  * Build the full prompt sent to the model.
//  * We separate system + user content; the model invocation may vary per SDK.
//  */
// function buildUserPrompt(userPrompt) {
//   return `${SYSTEM_PROMPT}\n\nUser Request: ${userPrompt}\n\nJSON Plan:`;
// }

// /**
//  * Generate plan using Gemini via @google/generative-ai
//  * Retries once automatically if the first response cannot be parsed as JSON.
//  */
// export const generatePlan = async (userPrompt) => {
//   try {
//     if (!config.gemini || !config.gemini.apiKey) {
//       const msg = 'Gemini API key is not configured. Set GEMINI_API_KEY (or OPENAI_API_KEY) in your environment.';
//       logger.error('LLM generatePlan called without API key');
//       return { success: false, error: 'No LLM API key', details: msg };
//     }

//     // Initialize client
//     const client = new GoogleGenerativeAI(config.gemini.apiKey);

//     // Build generative model object with generationConfig
//     const model = client.getGenerativeModel({
//       model: 'gemini-2.5-flash',
//       generationConfig: {
//         temperature: 0.0,
//         topK: 1,
//         topP: 0.95
//       }
//     });

//     const fullPrompt = buildUserPrompt(userPrompt);

//     logger.info('Requesting plan from Gemini', { model: config.gemini.model, promptPreview: userPrompt.slice(0, 200) });

//     // Helper to call model and parse response text
//     const callModelAndParse = async (extraInstruction = '') => {
//       const promptToSend = extraInstruction ? `${fullPrompt}\n\n${extraInstruction}` : fullPrompt;

//       // generateContent may return a result object; the SDK specifics can vary by version.
//       const generationResult = await model.generateContent(promptToSend);
//       // generationResult.response might be a Response-like object; await .response if necessary
//       const response = await generationResult.response;
//       // response.text() may be async
//       let rawText = (typeof response.text === 'function') ? await response.text() : String(response);

//       rawText = sanitizeLLMText(rawText);

//       // Try direct JSON parse
//       try {
//         const parsed = JSON.parse(rawText);
//         return { success: true, parsed, raw: rawText };
//       } catch (err) {
//         // Try to extract first balanced JSON object
//         const extracted = extractFirstBalancedJSONObject(rawText);
//         if (extracted) {
//           try {
//             const parsed2 = JSON.parse(extracted);
//             return { success: true, parsed: parsed2, raw: rawText };
//           } catch (err2) {
//             return { success: false, raw: rawText, error: 'JSON parse failed for extracted JSON', details: err2.message };
//           }
//         }
//         // nothing parseable
//         return { success: false, raw: rawText, error: 'No valid JSON found in model output', details: err.message };
//       }
//     };

//     // First attempt
//     let attempt = await callModelAndParse();

//     // If first attempt failed, try a single retry with an explicit "ONLY JSON" instruction
//     if (!attempt.success) {
//       logger.warn('LLM output not parseable; retrying once with stronger instruction', { reason: attempt.error });
//       const extraInstruction = 'If you previously returned non-JSON text, reply THIS TIME with ONLY the valid JSON plan (no explanations, no markdown, no fences).';
//       attempt = await callModelAndParse(extraInstruction);
//     }

//     if (!attempt.success) {
//       // If the API responded with 403 / unregistered caller, try detect in raw text and return helpful message
//       // (the SDK likely throws earlier with non-2xx; but keep fallback)
//       if (attempt.raw && /unregistered callers|Method doesn't allow unregistered callers|403 Forbidden/i.test(attempt.raw)) {
//         const details = 'Gemini API rejected the call (403). Ensure GEMINI_API_KEY is valid and the project is registered with Google Cloud Generative AI API and billing is enabled.';
//         logger.error('Gemini API returned 403-like error', { raw: attempt.raw });
//         return { success: false, error: 'LLM API access denied', details };
//       }

//       logger.error('Failed to parse Gemini response into JSON', { raw: attempt.raw, error: attempt.error, details: attempt.details });
//       return { success: false, error: 'Failed to parse LLM response', details: attempt };
//     }

//     // We have a parsed JSON object
//     const planJson = attempt.parsed;

//     // Basic sanity check (plan must have plan_name and steps array)
//     if (!planJson || typeof planJson !== 'object' || !planJson.plan_name || !Array.isArray(planJson.steps)) {
//       logger.error('Parsed plan JSON failed basic schema check', { planJson });
//       return {
//         success: false,
//         error: 'Parsed JSON did not meet minimal plan schema',
//         details: 'Plan must be an object with plan_name and steps[]'
//       };
//     }

//     logger.info('Successfully generated plan from Gemini', { planName: planJson.plan_name, model: config.gemini.model });

//     return {
//       success: true,
//       plan: planJson,
//       model: config.gemini.model,
//       raw: attempt.raw
//     };

//   } catch (error) {
//     // SDK throws: capture message and return helpful details
//     logger.error('LLM service error', error);

//     // Provide helpful hints if it's a permission error
//     if (error && error.message && /unregistered callers|403 Forbidden/i.test(error.message)) {
//       return {
//         success: false,
//         error: 'LLM API access denied',
//         details: 'Gemini API returned a permission error. Check GEMINI_API_KEY, ensure Generative AI API access is enabled for your project and billing is active.'
//       };
//     }

//     return {
//       success: false,
//       error: 'Failed to generate plan',
//       details: error.message || String(error)
//     };
//   }
// };

// export default { generatePlan };
