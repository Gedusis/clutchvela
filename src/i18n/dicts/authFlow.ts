import type { LangMap } from "./types";
export const authFlow: LangMap = {
  en: { authFlow: {
    rules: "At least 8 characters and 1 uppercase letter.", uppercase: "Include at least 1 uppercase letter",
    expiredTitle: "This reset link is no longer valid", expiredBody: "It may have expired or already been used. Request a new link to continue.",
    unavailableTitle: "We could not verify your link", unavailableBody: "Check your connection, then request a new reset link or try opening the email link again.",
    newLink: "Request a new reset link", recoveryTitle: "Reset your password", recoveryBody: "Enter your account email. If an account exists, we will send a reset link. Check your spam folder too.",
    sendLink: "Send reset link", support: "Forgot your email? Contact support", confirmTitle: "Check your inbox", confirmBody: "Open the confirmation email sent to {email} to finish creating your account. Check your spam folder too.",
    changeEmail: "Use a different email", showPassword: "Show password", hidePassword: "Hide password",
  } },
  fr: { authFlow: {
    rules: "Au moins 8 caractères et 1 lettre majuscule.", uppercase: "Ajoutez au moins 1 lettre majuscule",
    expiredTitle: "Ce lien de réinitialisation n’est plus valide", expiredBody: "Il a peut-être expiré ou a déjà été utilisé. Demandez un nouveau lien pour continuer.",
    unavailableTitle: "Impossible de vérifier votre lien", unavailableBody: "Vérifiez votre connexion, puis demandez un nouveau lien ou ouvrez à nouveau le lien reçu par e-mail.",
    newLink: "Demander un nouveau lien", recoveryTitle: "Réinitialiser votre mot de passe", recoveryBody: "Saisissez l’e-mail de votre compte. Si un compte existe, un lien sera envoyé. Vérifiez aussi vos courriers indésirables.",
    sendLink: "Envoyer le lien", support: "E-mail oublié ? Contacter l’assistance", confirmTitle: "Consultez votre messagerie", confirmBody: "Ouvrez l’e-mail de confirmation envoyé à {email} pour terminer la création de votre compte. Vérifiez aussi vos courriers indésirables.",
    changeEmail: "Utiliser un autre e-mail", showPassword: "Afficher le mot de passe", hidePassword: "Masquer le mot de passe",
  } },
  de: { authFlow: {
    rules: "Mindestens 8 Zeichen und 1 Großbuchstabe.", uppercase: "Mindestens 1 Großbuchstaben hinzufügen",
    expiredTitle: "Dieser Link ist nicht mehr gültig", expiredBody: "Er ist möglicherweise abgelaufen oder wurde bereits verwendet. Fordere einen neuen Link an.",
    unavailableTitle: "Der Link konnte nicht geprüft werden", unavailableBody: "Prüfe deine Verbindung. Fordere dann einen neuen Link an oder öffne den Link aus der E-Mail erneut.",
    newLink: "Neuen Link anfordern", recoveryTitle: "Passwort zurücksetzen", recoveryBody: "Gib deine Konto-E-Mail ein. Falls ein Konto existiert, senden wir einen Link. Prüfe auch deinen Spam-Ordner.",
    sendLink: "Link senden", support: "E-Mail vergessen? Support kontaktieren", confirmTitle: "Prüfe deinen Posteingang", confirmBody: "Öffne die Bestätigungs-E-Mail an {email}, um dein Konto einzurichten. Prüfe auch deinen Spam-Ordner.",
    changeEmail: "Andere E-Mail verwenden", showPassword: "Passwort anzeigen", hidePassword: "Passwort verbergen",
  } },
  es: { authFlow: {
    rules: "Al menos 8 caracteres y 1 letra mayúscula.", uppercase: "Incluye al menos 1 letra mayúscula",
    expiredTitle: "Este enlace ya no es válido", expiredBody: "Puede haber caducado o haberse utilizado. Solicita un nuevo enlace para continuar.",
    unavailableTitle: "No pudimos verificar tu enlace", unavailableBody: "Comprueba tu conexión y solicita un nuevo enlace o vuelve a abrir el enlace del correo.",
    newLink: "Solicitar un nuevo enlace", recoveryTitle: "Restablecer tu contraseña", recoveryBody: "Introduce el correo de tu cuenta. Si existe una cuenta, enviaremos un enlace. Revisa también la carpeta de spam.",
    sendLink: "Enviar enlace", support: "¿Olvidaste tu correo? Contactar con soporte", confirmTitle: "Revisa tu correo", confirmBody: "Abre el correo de confirmación enviado a {email} para terminar de crear tu cuenta. Revisa también la carpeta de spam.",
    changeEmail: "Usar otro correo", showPassword: "Mostrar contraseña", hidePassword: "Ocultar contraseña",
  } },
};
