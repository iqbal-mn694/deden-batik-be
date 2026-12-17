import Joi from 'joi';

const SERIES_ID_REGEX = /^[a-z0-9-]+$/;

export const skemaQueryForecast = Joi.object({
    seriesId: Joi.string().pattern(SERIES_ID_REGEX).max(60).optional().messages({
        'string.pattern.base': 'Format seriesId tidak valid.',
    }),
    granularity: Joi.string().valid('month', 'week').default('month'),
    horizon: Joi.number().integer().min(1).optional(),
    historyPoints: Joi.number().integer().min(1).max(104).optional().messages({
        'number.min': 'historyPoints minimal 1.',
        'number.max': 'historyPoints maksimal 104.',
    }),
}).custom((value, helpers) => {
    const isWeek = value.granularity === 'week';
    const maxHorizon = isWeek ? 4 : 3;
    const horizon = value.horizon ?? (isWeek ? 4 : 3);
    if (horizon > maxHorizon) {
        return helpers.message(
            isWeek
                ? 'Horizon prediksi mingguan maksimal 4 minggu.'
                : 'Horizon prediksi maksimal 3 bulan.'
        );
    }
    value.horizon = horizon;
    value.historyPoints = value.historyPoints ?? (isWeek ? 26 : 12);
    return value;
});
