/**
 * Tabelas de 2026.
 *
 * INSS (empregado): Portaria Interministerial MPS/MF nº 13, de 09/01/2026.
 * IRRF: tabela progressiva da Lei 15.191/2025 e tabela de redução mensal da
 * Lei 15.270/2025 (Receita Federal, "Tributação de 2026").
 */
export default {
    ano: 2026,
    inss: {
        fonte: 'Portaria Interministerial MPS/MF nº 13/2026',
        faixas: [
            { ate: '1621.00', aliquota: '7.5' },
            { ate: '2902.84', aliquota: '9' },
            { ate: '4354.27', aliquota: '12' },
            { ate: '8475.55', aliquota: '14' },
        ],
    },
    irrf: [
        {
            aPartirDoMes: 1,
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
    // Redução mensal: até 5.000,00 zera o imposto (redução de até 312,89);
    // de 5.000,01 a 7.350,00 a redução é 978,62 − 0,133145 × rendimentos.
    redutor: {
        fonte: 'Lei 15.270/2025',
        isencaoAte: '5000.00',
        reducaoMaxima: '312.89',
        limite: '7350.00',
        constante: '978.62',
        coeficiente: '0.133145',
    },
};
