# Security headers of the responses served by this nginx. A location that adds any header loses the inherited
# ones, so every such location includes this file. $hsts_header is empty in development.
# $error_tracking_origin (ERROR_TRACKING_ORIGIN) adds the GlitchTip origin to connect-src; empty leaves it out.
# $chatbot_origin (CHATBOT_ORIGIN) does the same for the chatbot, which the AI documents and AI usage & cost pages call.
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header X-Frame-Options SAMEORIGIN always;
add_header Strict-Transport-Security $hsts_header always;
# camera: this site only, for scanning QR labels (Inventory audit, 5S audit); the browser still asks the person.
add_header Permissions-Policy "camera=(self), microphone=(), geolocation=(), payment=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://login.microsoftonline.com https://*.microsoftonline.com ws: wss: $error_tracking_origin $chatbot_origin; frame-src 'self' https://login.microsoftonline.com https://*.microsoftonline.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self';" always;
