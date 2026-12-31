'use strict';

const { z } = require('zod');
const { limitesSchema } = require('../garage/schemas');
const {
    fichaCarroSchema,
    vehicleSchema,
    fieldConfigSchema
} = require('../tuner/schemas');

// Proibido aceitar chave de API pelo body: apenas process.env.GEMINI_API_KEY é aceita no servidor.
const agentTunningSchema = z.object({
    fichaCarro: fichaCarroSchema.optional().default({}),
    limites: limitesSchema.optional().default({}),
    instrucaoUsuario: z.string().trim().max(1500).optional().default(''),
    modo: z.enum(['agente', 'combinado']).optional().default('combinado'),
    agentStyle: z.enum(['tecnico', 'agressivo', 'balanceado', 'drift']).optional().default('tecnico'),
    agentPriority: z.string().trim().max(60).optional().default('equilibrio'),
    agentTemperature: z.coerce.number().min(0).max(2).optional().default(0.4)
}).strict();

const agentPipelineSchema = z.object({
    vehicle: vehicleSchema,
    fields: z.record(z.string().max(60), fieldConfigSchema).optional().default({}),
    limites: limitesSchema.optional().default({}),
    mode: z.enum(['agent', 'full']).optional().default('full'),
    instrucao: z.string().trim().max(1500).optional().default('')
}).strict();

const adminData2ImportSchema = z.object({
    forcar: z.boolean().optional().default(false),
    arquivos: z.array(z.string().trim().min(1).max(120)).max(20).nullable().optional()
}).strict();

module.exports = {
    agentTunningSchema,
    agentPipelineSchema,
    adminData2ImportSchema
};
