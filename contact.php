<?php
// Contact form handler for IONOS hosting (PHP mail()). Sends to info@zoistek.com.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Location: /'); exit; }

// honeypot: bots fill the hidden "website" field
if (!empty($_POST['website'])) { header('Location: /thanks.html'); exit; }

$str = fn($k) => is_string($_POST[$k] ?? null) ? $_POST[$k] : ''; // a field sent as an array counts as empty
$clean = fn($k, $max) => trim(mb_substr(str_replace(["\r", "\n"], ' ', $str($k)), 0, $max));
$name    = $clean('name', 100);
$email   = filter_var(trim($str('email')), FILTER_VALIDATE_EMAIL);
$service = $clean('service', 60);
$message = trim(mb_substr($str('message'), 0, 5000));

if (!$name || !$email || !$message) { http_response_code(400); exit('Please fill in your name, a valid email and a message. <a href="/#contact">Go back</a>'); }

$body = "Name: $name\nEmail: $email\nService: $service\n\n$message";
$headers = "From: Zoistek Website <noreply@zoistek.com>\r\nReply-To: $email\r\nContent-Type: text/plain; charset=UTF-8";

if (mail('info@zoistek.com', "New enquiry: $service – $name", $body, $headers)) {
  header('Location: /thanks.html');
} else {
  http_response_code(500);
  echo 'Sorry, the message could not be sent. Please email <a href="mailto:info@zoistek.com">info@zoistek.com</a>.';
}
