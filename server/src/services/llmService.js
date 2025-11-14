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