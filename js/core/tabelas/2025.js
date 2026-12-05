/**
 * Tabelas de 2025.
 *
 * INSS (empregado): Portaria Interministerial MPS/MF nº 6, de 10/01/2025.
 * IRRF: jan–abr usa a tabela da Lei 14.848/2024; a partir de maio vale a
 * MP 1.294/2025 (convertida na Lei 15.191/2025).
 * Valores em texto decimal para não passar por ponto flutuante.
 */
export default {
    ano: 2025,
    inss: {
        fonte: 'Portaria Interministerial MPS/MF nº 6/2025',
        faixas: [
            { ate: '1518.00', aliquota: '7.5' },
            { ate: '2793.88', aliquota: '9' },
            { ate: '4190.83', aliquota: '12' },
            { ate: '8157.41', aliquota: '14' },
        ],
    },
    irrf: [
        {
            aPartirDoMes: 1,
            fonte: 'Lei 14.848/2024',
            simplificado: '564.80',
            faixas: [
                { ate: '2259.20', aliquota: '0', deducao: '0' },
                { ate: '2826.65', aliquota: '7.5', deducao: '169.44' },
                { ate: '3751.05', aliquota: '15', deducao: '381.44' },
                { ate: '4664.68', aliquota: '22.5', deducao: '662.77' },
                { ate: null, aliquota: '27.5', deducao: '896.00' },
            ],
        },
        {
            aPartirDoMes: 5,
            fonte: 'Lei 15.191/2025',
            simplificado: '607.20',
            faixas: [
                { ate: '2428.80', aliquota: '0', deducao: '0' },
                { ate: '2826.65', aliquota: '7.5', deducao: '182.16' },
                { ate: '3751.05', aliquota: '15', deducao: '394.16' },
                { ate: '4664.68', aliquota: '22.5', deducao: '675.49' },
                { ate: null, aliquota: '27.5', deducao: '908.73' },
            ],
        },
    ],
    redutor: null,
};
