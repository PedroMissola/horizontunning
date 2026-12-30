'use strict';

const { z } = require('zod');
const { LIMIT_KEYS } = require('../../shared/limites');

const idParamSchema = z.object({
    id: z.coerce.number().int().positive()
}).strict();

const limitesShape = {};
for (const key of LIMIT_KEYS) {
    limitesShape[key] = z.coerce.number().finite().optional();
}
const limitesSchema = z.object(limitesShape).strict();

const createCarSchema = z.object({
    nome: z.string().trim().min(1, 'O nome do carro é obrigatório.').max(160),
    descricao: z.string().trim().max(500).optional(),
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
    tipoPneu: z.string().trim().min(1).max(60).optional(),
    estiloPilotagem: z.string().trim().min(1).max(60).optional(),
    usoUrbano: z.boolean().optional(),
    corCarro: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, 'Cor hex inválida.').optional(),
    limites: limitesSchema.optional()
}).strict();

const updateCarSchema = createCarSchema.partial().strict();

const setupDadosSchema = z.object({
    pneuDianteiro: z.coerce.number().finite().optional(),
    pneuTraseiro: z.coerce.number().finite().optional(),
    camberDianteiro: z.coerce.number().finite().optional(),
    camberTraseiro: z.coerce.number().finite().optional(),
    toeDianteiro: z.coerce.number().finite().optional(),
    toeTraseiro: z.coerce.number().finite().optional(),
    casterDianteiro: z.coerce.number().finite().optional(),
    arbDianteira: z.coerce.number().finite().optional(),
    arbTraseira: z.coerce.number().finite().optional(),
    molaDianteira: z.coerce.number().finite().optional(),
    molaTraseira: z.coerce.number().finite().optional(),
    alturaDianteira: z.coerce.number().finite().optional(),
    alturaTraseira: z.coerce.number().finite().optional(),
    retornoDianteiro: z.coerce.number().finite().optional(),
    retornoTraseiro: z.coerce.number().finite().optional(),
    compDianteira: z.coerce.number().finite().optional(),
    compTraseira: z.coerce.number().finite().optional(),
    aeroDianteira: z.coerce.number().finite().optional(),
    aeroTraseira: z.coerce.number().finite().optional(),
    freioBalanco: z.coerce.number().finite().optional(),
    freioPressao: z.coerce.number().finite().optional(),
    diffDiantAcel: z.coerce.number().finite().optional(),
    diffDiantDesac: z.coerce.number().finite().optional(),
    diffTrasAcel: z.coerce.number().finite().optional(),
    diffTrasDesac: z.coerce.number().finite().optional(),
    diffCentro: z.coerce.number().finite().optional(),
    estiloPilotagem: z.string().trim().max(60).optional(),
    usoUrbano: z.boolean().optional(),
    transmissao: z.enum(['AWD', 'RWD', 'FWD']).optional(),
    posicaoMotor: z.enum(['Dianteiro', 'Central', 'Traseiro']).optional(),
    tipoPneu: z.string().trim().max(60).optional(),
    peso: z.coerce.number().finite().optional(),
    potencia: z.coerce.number().finite().optional(),
    unidadePotencia: z.string().trim().max(10).optional(),
    torque: z.coerce.number().finite().optional(),
    unidadeTorque: z.string().trim().max(10).optional(),
    cilindrada: z.coerce.number().finite().optional(),
    pesoDianteira: z.coerce.number().finite().optional(),
    velocidadeMaxima: z.coerce.number().finite().optional(),
    acel0a97: z.coerce.number().finite().optional(),
    acel0a161: z.coerce.number().finite().optional(),
    gLateral: z.coerce.number().finite().optional(),
    marchas: z.coerce.number().finite().optional(),
    rpmLimite: z.coerce.number().finite().optional()
}).strict();

const createSetupSchema = z.object({
    nomeSetup: z.string().trim().min(1, 'O nome do setup é obrigatório.').max(160),
    carId: z.coerce.number().int().positive().nullable().optional(),
    estiloPilotagem: z.string().trim().max(60).optional(),
    scoreFinal: z.coerce.number().int().min(0).max(100).optional(),
    geradoPorIa: z.boolean().optional(),
    explicacaoIa: z.string().max(4000).optional(),
    dados: setupDadosSchema.optional().default({})
}).strict();

const updateSetupSchema = z.object({
    nomeSetup: z.string().trim().min(1).max(160).optional(),
    carId: z.coerce.number().int().positive().nullable().optional(),
    estiloPilotagem: z.string().trim().max(60).optional(),
    scoreFinal: z.coerce.number().int().min(0).max(100).optional(),
    geradoPorIa: z.boolean().optional(),
    explicacaoIa: z.string().max(4000).optional(),
    dados: setupDadosSchema.optional()
}).strict();

const listSetupsQuerySchema = z.object({
    carId: z.coerce.number().int().positive().optional()
}).strict();

// user_settings: APENAS preferências pessoais e limites; NUNCA geminiApiKey ou prompt global
const updateUserSettingsSchema = z.object({
    activeCarId: z.coerce.number().int().positive().nullable().optional(),
    limites: limitesSchema.optional(),
    unidadePotenciaPadrao: z.enum(['kW', 'cv', 'hp', 'PS']).optional(),
    unidadeTorquePadrao: z.enum(['Nm', 'kgfm']).optional()
}).strict();

module.exports = {
    idParamSchema,
    limitesSchema,
    createCarSchema,
    updateCarSchema,
    createSetupSchema,
    updateSetupSchema,
    listSetupsQuerySchema,
    updateUserSettingsSchema
};
