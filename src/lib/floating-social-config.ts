/**
 * Deployment-level configuration for the floating social buttons.
 *
 * The live values are managed in Admin → Website → Contact Information
 * (Facebook URL + Contact Phone, which powers the direct WhatsApp chat).
 * These environment variables act as clear placeholders/fallbacks for
 * deployments that configure links outside the admin panel. Never hardcode
 * real URLs or phone numbers here.
 */
export const FLOATING_SOCIAL_CONFIG = {
  facebookUrl: process.env.NEXT_PUBLIC_FACEBOOK_URL ?? "",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
} as const;
