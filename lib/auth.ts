import { db } from '@/lib/db';

export async function requireIdentity() {
    const userId = "dummy_user";
    if (!userId) {
        throw new Error('Not authenticated.');
    }
    const user: { primaryEmailAddress: { emailAddress: string }; publicMetadata: { role?: string; isAdmin?: boolean }; privateMetadata?: { role: string }; isAdmin?: boolean } = { primaryEmailAddress: { emailAddress: "admin@dvla.gov.gh" }, publicMetadata: { role: "admin" } };
    return { userId, user };
}

export async function requireAdmin() {
    const { userId, user } = await requireIdentity();

    // Load security settings from MySQL
    let allowAny = false;
    let adminDomain: string | undefined;

    try {
        const [rows] = await db.query('SELECT value FROM Setting WHERE \`key\` = ?', ['security_allow_any_authenticated']);
        if ((rows as { value: boolean | string }[]).length > 0) {
            const val = (rows as { value: boolean | string }[])[0].value;
            allowAny = val === true || val === 'true';
        }

        const [domainRows] = await db.query('SELECT value FROM Setting WHERE \`key\` = ?', ['admin_email_domain']);
        if ((domainRows as { value: string }[]).length > 0) {
            adminDomain = String((domainRows as { value: string }[])[0].value);
        }

        // First-run fallback
        if (!allowAny && !adminDomain) {
            const [allRows] = await db.query('SELECT id FROM Setting LIMIT 1');
            if ((allRows as { id: string }[]).length === 0) {
                allowAny = true;
            }
        }
    } catch (error) {
        console.error('Error fetching settings for auth:', error);
    }

    // Get user primary email
    const email = user?.primaryEmailAddress?.emailAddress?.toLowerCase();

    // Check custom claims
    const isCustomAdminObj = user?.publicMetadata?.role === 'admin'
        || user?.publicMetadata?.isAdmin
        || user?.privateMetadata?.role === 'admin';

    const hasDvlaEmail = email?.endsWith('@dvla.gov');
    const hasAdminDomainEmail = adminDomain && email?.endsWith(`@${adminDomain.toLowerCase()}`);

    const allowed = allowAny || hasDvlaEmail || hasAdminDomainEmail || isCustomAdminObj;

    if (!allowed) {
        throw new Error('Admin access required.');
    }

    return { userId, user, email };
}
