import {
    loginAdmin,
    logoutAdmin,
    ambilProfilAdmin,
    ubahSandiAdmin,
} from '../services/authService.js';

/**
 * POST /api/v1/auth/login
 */
export const handleLogin = async (req, res, next) => {
    const { username, password } = req.dataLogin;

    try {
        const { accessToken, expiresAt, user } = await loginAdmin(username, password);

        return res.status(200).json({
            success: true,
            data: {
                accessToken,
                expiresAt,
                user,
            },
        });
    } catch (err) {
        return next(err);
    }
};

/**
 * POST /api/v1/auth/logout
 */
export const handleLogout = (req, res) => {
    logoutAdmin(req.accessToken, req.penggunaLogin?.exp);
    return res.status(200).json({
        success: true,
        data: {
            message: 'Logout berhasil.',
        },
    });
};

/**
 * GET /api/v1/auth/me
 */
export const handleGetMe = async (req, res, next) => {
    try {
        const user = await ambilProfilAdmin(req.penggunaLogin.id);
        return res.status(200).json({
            success: true,
            data: user,
        });
    } catch (err) {
        return next(err);
    }
};

/**
 * PUT /api/v1/auth/password
 */
export const handleUbahSandi = async (req, res, next) => {
    const { currentPassword, newPassword } = req.dataUbahSandi;

    try {
        const { accessToken, expiresAt, user } = await ubahSandiAdmin(
            req.penggunaLogin.id,
            currentPassword,
            newPassword
        );
        return res.status(200).json({
            success: true,
            data: {
                accessToken,
                expiresAt,
                user,
            },
        });
    } catch (err) {
        return next(err);
    }
};
