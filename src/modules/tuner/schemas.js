'use strict';

const { z } = require('zod');
const { limitesSchema } = require('../garage/schemas');

const fichaCarroSchema = z.object({
    nomeCarro: z.string().trim().max(160).optional(),
    nome: z.string().trim().max(160).optional(),
    potencia: z.coerce.number().finite().positive().max(5000).optional(),
    unidadePotencia: z.enum(['kW', 'cv', 'hp', 'PS']).optional(),
    torque: z.coerce.number().finite().positive().max(10000).optional(),
    unidadeTorque: z.enum(['Nm', 'kgfm']).optional(),
    peso: z.coerce.number().finite().min(200).max(6000).optional(),
    pesoDianteira: z.coerce.number().finite().min(10).max(90).optional(),
    cilindrada: z.coerce.number().finite().min(0.1).max(20).optional(),
    transmissao: z.enum(['AWD', 'RWD', 'FWD']).optional(),
    posicaoMotor: z.enum(['Dianteiro', 'Central', 'Traseiro']).optional(),
    velocidadeMaxima: z.coerce.number().finite().min(50).max(700).optional(),
    acel0a97: z.coerce.number().finite().min(0.3).max(30).optional(),
    acel0a161: z.coerce.number().finite().min(0.5).max(60).optional(),
    gLateral: z.coerce.number().finite().min(0.2).max(5).optional(),
    tipoPneu: z.string().trim().max(60).optional(),
    estiloPilotagem: z.string().trim().max(60).optional(),
    usoUrbano: z.boolean().optional(),
    camposDesativados: z.array(z.string().trim().max(60)).max(40).optional()
}).strict();

const calculateSchema = z.object({
    fichaCarro: fichaCarroSchema.optional().default({}),
    limites: limitesSchema.optional().default({}),
    instrucaoUsuario: z.string().trim().max(1000).optional().default('')
}).strict();

const vehicleSchema = z.object({
    nomeCarro: z.string().trim().max(160).optional(),
    modelo: z.string().trim().max(160).optional(),
    nome: z.string().trim().max(160).optional(),
    classePI: z.string().trim().max(20).optional(),
    classe: z.string().trim().max(20).optional(),
    transmissao: z.string().trim().max(10).optional(),
    posicaoMotor: z.string().trim().max(20).optional(),
    layout: z.string().trim().max(20).optional(),
    potencia: z.coerce.number().finite(),
    torque: z.coerce.number().finite(),
    peso: z.coerce.number().finite(),
    pesoDianteira: z.coerce.number().finite(),
    velocidadeMaxima: z.coerce.number().finite(),
    estiloPilotagem: z.string().trim().max(60).optional(),
    cenario: z.string().trim().max(60).optional(),
    tipoPneu: z.string().trim().max(60).optional(),
    usoUrbano: z.boolean().optional(),
    marchas: z.coerce.number().finite().optional(),
    rpmLimite: z.coerce.number().finite().optional(),
    cilindrada: z.coerce.number().finite().optional(),
    acel0a97: z.coerce.number().finite().optional(),
    acel0a161: z.coerce.number().finite().optional(),
    gLateral: z.coerce.number().finite().optional()
}).strict();

const fieldConfigSchema = z.union([
    z.coerce.number().finite(),
    z.object({
        enabled: z.boolean().optional(),
        currentValue: z.coerce.number().finite().optional(),
        minValue: z.coerce.number().finite().optional(),
        maxValue: z.coerce.number().finite().optional(),
        lockedReason: z.string().trim().max(200).optional()
    }).strict()
]);

const tunerPipelineSchema = z.object({
    vehicle: vehicleSchema,
    fields: z.record(z.string().max(60), fieldConfigSchema).optional().default({}),
    limites: limitesSchema.optional().default({})
}).strict();

module.exports = {
    fichaCarroSchema,
    vehicleSchema,
    fieldConfigSchema,
    calculateSchema,
    tunerPipelineSchema
};
