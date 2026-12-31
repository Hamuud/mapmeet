// What each MapMeet email says. How they look is in layout.mjs.
//
// Only variables Supabase really fills in for that email are used; the list
// is in docs/mapmeet-email-rebranding/. "1 hour" is the project's setting
// (Authentication → Sign In / Providers → Email → Email OTP expiration): if that
// changes, change LASTS too.
import {
  button,
  code,
  facts,
  layout,
  link,
  paragraph,
  say,
  steps,
  strong,
  subject,
  support,
} from './layout.mjs';

const LASTS = { en: '1 hour', uk: 'години' };

const linkOnce = say(
  `The link works once and expires in ${LASTS.en}.`,
  `Посилання спрацює один раз і діє протягом ${LASTS.uk}.`,
);

/** The page on the website that signs people in from a link's hash, in the
 *  app or in the browser. It does nothing until a button is pressed, so a
 *  mail scanner that opens every link can't use one up. */
const page = (type) =>
  `{{ .SiteURL }}/auth-confirm#token_hash={{ .TokenHash }}${type ? `&amp;type=${type}` : ''}`;

/** True when the app or the website asked for this email, so that
 *  Supabase's own link leads straight back there and signs the person in.
 *
 *  False for anything sent from the Supabase dashboard. Those links would
 *  carry a ready-made session, which the app refuses because anybody could
 *  forge one, so such emails go through `page` instead. */
const ASKED_IN_APP = '{{- $asked := eq (printf "%.5s" .TokenHash) "pkce_" -}}';

const mainLink = (type) =>
  `{{ if $asked }}{{ .ConfirmationURL }}{{ else }}${page(type)}{{ end }}`;

const fallback = (type) =>
  `{{ if $asked }}${say("The button didn't open MapMeet?", 'Кнопка не відкрила MapMeet?')} ${link(page(type), say('Use this link instead', 'Скористайтеся цим посиланням'))}. {{ end }}`;

const forgot = say(
  'Open MapMeet, sign out if you are signed in, and tap “Forgot?” on the sign-in screen to choose a new password.',
  'Відкрийте MapMeet, вийдіть з акаунта, якщо вхід виконано, і натисніть «Забули?» на екрані входу, щоб обрати новий пароль.',
);

const tellUs = say(
  `Write to ${support()} from this address and we'll help you secure the account.`,
  `Напишіть нам на ${support()} з цієї адреси, і ми допоможемо захистити акаунт.`,
);

const wasntYou = say("Wasn't you?", 'Це були не ви?');

const ifYou = say(
  'If this was you, there is nothing to do.',
  'Якщо це були ви, нічого робити не потрібно.',
);

const why = say(
  'You received this email because it concerns the security of your MapMeet account.',
  'Ви отримали цей лист, бо він стосується безпеки вашого акаунта MapMeet.',
);

const account = [say('Account', 'Акаунт'), '{{ .Email }}'];

const provider = `{{ if eq .Provider "google" }}Google{{ else if eq .Provider "apple" }}Apple{{ else if eq .Provider "email" }}${say('Email and password', 'Пошта й пароль')}{{ else if eq .Provider "phone" }}${say('Phone number', 'Номер телефону')}{{ else }}{{ .Provider }}{{ end }}`;

const factor = `{{ if eq .FactorType "totp" }}${say('Authenticator app', 'Застосунок-автентифікатор')}{{ else if eq .FactorType "phone" }}${say('Text message', 'SMS-повідомлення')}{{ else if eq .FactorType "webauthn" }}${say('Passkey or security key', 'Ключ доступу')}{{ else }}{{ .FactorType }}{{ end }}`;

/** `slug` is the template's address in the Supabase dashboard. */
export const emails = [
  // ── Authentication ─────────────────────────────────────────────────
  {
    slug: 'confirm-sign-up',
    subject: subject(
      'Welcome to MapMeet — confirm your email',
      'Вітаємо в MapMeet — підтвердьте пошту',
    ),
    body: layout({
      title: say('Welcome to MapMeet', 'Вітаємо в MapMeet'),
      preview: say(
        'One tap and your account is ready.',
        'Один дотик — і ваш акаунт готовий.',
      ),
      content: [
        paragraph(
          say(
            'Please confirm that this email address is yours. Tap the button on the device where you signed up: MapMeet opens and you are signed in.',
            'Підтвердьте, будь ласка, що це ваша адреса пошти. Натисніть кнопку на тому пристрої, де ви реєструвалися: MapMeet відкриється, і вхід уже буде виконано.',
          ),
        ),
        button('{{ .ConfirmationURL }}', say('Verify my email', 'Підтвердити пошту')),
        // Only accounts made in a version of the app with a field for the
        // code carry a language, so nobody is shown one they can't use.
        `{{ if .Data.locale }}${paragraph(say('Or type this code in the app:', 'Або введіть цей код у застосунку:'))}${code()}{{ end }}`,
      ],
      note: [
        `${say("The button didn't open MapMeet?", 'Кнопка не відкрила MapMeet?')} ${link(page(), say('Use this link instead', 'Скористайтеся цим посиланням'))}. ${say(`This email works once and expires in ${LASTS.en}.`, `Лист спрацює один раз і діє протягом ${LASTS.uk}.`)}`,
        say(
          "Didn't sign up for MapMeet? Ignore this email. The account can't be used until the address is confirmed.",
          'Не реєструвалися в MapMeet? Проігноруйте цей лист. Акаунтом не можна користуватися, доки адресу не підтверджено.',
        ),
      ],
    }),
  },
  {
    slug: 'invite-user',
    subject: subject("You've been invited to join MapMeet", 'Вас запрошують до MapMeet'),
    body: layout({
      title: say("You're invited to MapMeet", 'Вас запрошують до MapMeet'),
      preview: say(
        'Accept the invitation to open your account.',
        'Прийміть запрошення, щоб відкрити акаунт.',
      ),
      content: [
        paragraph(
          say(
            'Somebody has invited you to join MapMeet. It shows what is happening around you on one map, from a coffee walk to a concert, and lets you join and chat with the people going.',
            'Хтось запросив вас приєднатися до MapMeet. Він показує на одній карті все, що відбувається поруч: від прогулянки з кавою до концерту. Ви можете долучитися й спілкуватися з тими, хто йде.',
          ),
        ),
        facts([[say('Invitation for', 'Запрошення для'), '{{ .Email }}']]),
        button(page('invite'), say('Accept invitation', 'Прийняти запрошення')),
        steps(say('What happens next', 'Що буде далі'), [
          say(
            'Your email address is confirmed and you are signed in.',
            'Вашу адресу буде підтверджено, а вхід виконано.',
          ),
          say(
            'You choose a name and username, and enter your date of birth.',
            'Ви оберете ім’я та нікнейм і вкажете дату народження.',
          ),
          say(
            'To sign in on another device later, tap “Forgot?” on the sign-in screen and set a password.',
            'Щоб згодом увійти на іншому пристрої, натисніть «Забули?» на екрані входу й задайте пароль.',
          ),
        ]),
      ],
      note: [
        say(
          `The invitation works once and expires in ${LASTS.en}.`,
          `Запрошення спрацює один раз і діє протягом ${LASTS.uk}.`,
        ),
        say(
          "Not expecting this? Ignore this email. The account can't be used until the invitation is accepted.",
          'Не чекали на запрошення? Проігноруйте цей лист. Акаунтом не можна користуватися, доки запрошення не прийнято.',
        ),
      ],
    }),
  },
  {
    slug: 'magic-link-or-otp',
    subject: subject('Your MapMeet sign-in link', 'Ваше посилання для входу в MapMeet'),
    body: layout({
      setup: ASKED_IN_APP,
      title: say('Sign in to MapMeet', 'Вхід у MapMeet'),
      preview: say(
        'Tap the button to sign in. No password needed.',
        'Натисніть кнопку, щоб увійти. Пароль не потрібен.',
      ),
      content: [
        paragraph(
          say(
            `We received a request to sign in to MapMeet as ${strong('{{ .Email }}')}. Tap the button and you are in, no password needed.`,
            `Ми отримали запит на вхід у MapMeet з адресою ${strong('{{ .Email }}')}. Натисніть кнопку — і готово, пароль не потрібен.`,
          ),
        ),
        button(mainLink('magiclink'), say('Sign in to MapMeet', 'Увійти в MapMeet')),
      ],
      note: [
        `${fallback('magiclink')}${linkOnce}`,
        say(
          "Didn't ask to sign in? Ignore this email and don't forward it: whoever has the link can sign in as you.",
          'Не намагалися увійти? Проігноруйте цей лист і не пересилайте його: той, хто має посилання, зможе увійти замість вас.',
        ),
      ],
    }),
  },
  {
    slug: 'change-email-address',
    subject: subject(
      'Confirm your new email address — MapMeet',
      'Підтвердьте нову адресу пошти — MapMeet',
    ),
    body: layout({
      title: say('Confirm your new email address', 'Підтвердьте нову адресу пошти'),
      preview: say(
        'Nothing changes until both addresses are confirmed.',
        'Нічого не зміниться, доки не підтверджено обидві адреси.',
      ),
      content: [
        paragraph(
          say(
            'We received a request to change the email address of your MapMeet account.',
            'Ми отримали запит на зміну адреси пошти вашого акаунта MapMeet.',
          ),
        ),
        facts([
          [say('Current address', 'Поточна адреса'), '{{ .Email }}', '.Email'],
          [say('New address', 'Нова адреса'), '{{ .NewEmail }}'],
        ]),
        button(
          '{{ .ConfirmationURL }}',
          say('Confirm new email', 'Підтвердити нову адресу'),
        ),
        paragraph(
          say(
            'For your security we send this email to both addresses. Your address changes after you press the button in each of them.',
            'Для безпеки ми надсилаємо цей лист на обидві адреси. Адресу буде змінено, коли ви натиснете кнопку в кожному з листів.',
          ),
        ),
      ],
      note: [
        `${linkOnce} ${say('The button is missing or does nothing?', 'Кнопки немає або вона не працює?')} ${link('{{ .ConfirmationURL }}', say('Open the link here', 'Відкрийте посилання тут'))}.`,
        `${say("Didn't ask for this? Don't press the button, and your address stays the same.", 'Не просили про це? Не натискайте кнопку — і адреса залишиться незмінною.')} ${forgot}`,
      ],
    }),
  },
  {
    slug: 'reset-password',
    subject: subject('Reset your MapMeet password', 'Скидання пароля MapMeet'),
    body: layout({
      setup: ASKED_IN_APP,
      title: say('Choose a new password', 'Оберіть новий пароль'),
      preview: say(
        'Tap the button to choose a new password.',
        'Натисніть кнопку, щоб обрати новий пароль.',
      ),
      content: [
        paragraph(
          say(
            `We received a request to reset the password for ${strong('{{ .Email }}')}. {{ if $asked }}Tap the button on the device where you asked for it: MapMeet opens and you can choose a new one.{{ else }}Tap the button to choose a new one.{{ end }}`,
            `Ми отримали запит на скидання пароля для ${strong('{{ .Email }}')}. {{ if $asked }}Натисніть кнопку на тому пристрої, де ви це зробили: MapMeet відкриється, і ви зможете обрати новий.{{ else }}Натисніть кнопку, щоб обрати новий.{{ end }}`,
          ),
        ),
        button(mainLink('recovery'), say('Reset password', 'Скинути пароль')),
      ],
      note: [
        `${fallback('recovery')}${linkOnce}`,
        say(
          "Didn't ask for this? Ignore this email and don't forward it. Your password hasn't changed.",
          'Не просили про це? Проігноруйте цей лист і не пересилайте його. Ваш пароль не змінився.',
        ),
      ],
    }),
  },
  {
    slug: 'reauthentication',
    subject: subject(
      'Your MapMeet security verification code',
      'Ваш код підтвердження MapMeet',
    ),
    body: layout({
      title: say('Your verification code', 'Ваш код підтвердження'),
      preview: say(
        "Enter it in MapMeet to confirm that it's you.",
        'Введіть його в MapMeet, щоб підтвердити, що це ви.',
      ),
      content: [
        paragraph(
          say(
            "Enter this code in MapMeet to confirm that it's you. We ask for it before an important change to your account.",
            'Введіть цей код у MapMeet, щоб підтвердити, що це ви. Ми просимо його перед важливою зміною у вашому акаунті.',
          ),
        ),
        code(),
      ],
      note: [
        say(
          `The code works once and expires in ${LASTS.en}. Don't share it with anyone, even if they say they are from MapMeet.`,
          `Код спрацює один раз і діє протягом ${LASTS.uk}. Не повідомляйте його нікому, навіть якщо людина каже, що вона з MapMeet.`,
        ),
        `${say("Didn't ask for a code? Somebody may be signed in to your account.", 'Не запитували код? Можливо, хтось увійшов у ваш акаунт.')} ${forgot}`,
      ],
    }),
  },

  // ── Security notifications ─────────────────────────────────────────
  // No buttons here on purpose: a "your account was changed" email with a
  // button in it is exactly what a phishing message looks like.
  {
    slug: 'password-changed',
    subject: subject(
      'Your MapMeet password has been changed',
      'Ваш пароль MapMeet змінено',
    ),
    body: layout({
      title: say('Your password was changed', 'Ваш пароль змінено'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('The password of your MapMeet account was changed.', 'Пароль вашого акаунта MapMeet було змінено.')} ${ifYou}`,
        ),
        facts([account]),
        steps(wasntYou, [forgot, tellUs]),
      ],
      note: [why],
    }),
  },
  {
    slug: 'email-address-changed',
    subject: subject(
      'Your MapMeet email address has been updated',
      'Вашу адресу пошти в MapMeet змінено',
    ),
    body: layout({
      title: say('Your email address was changed', 'Вашу адресу пошти змінено'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('The email address of your MapMeet account was changed. From now on, sign in with the new one.', 'Адресу пошти вашого акаунта MapMeet було змінено. Відтепер входьте з новою адресою.')} ${ifYou}`,
        ),
        facts([
          [say('Previous address', 'Попередня адреса'), '{{ .OldEmail }}', '.OldEmail'],
          [say('New address', 'Нова адреса'), '{{ .Email }}', '.Email'],
        ]),
        // This one goes to the old address, and a password reset would go
        // to the new one, so "Forgot?" is no help to the person reading it.
        steps(wasntYou, [
          say(
            `Write to ${support()} from this address right away. Password reset emails now go to the new address, so you can't undo this in the app.`,
            `Одразу напишіть нам на ${support()} з цієї адреси. Листи для скидання пароля тепер надходять на нову адресу, тож скасувати це в застосунку не вийде.`,
          ),
        ]),
      ],
      note: [why],
    }),
  },
  {
    slug: 'phone-number-changed',
    subject: subject(
      'Your MapMeet phone number has been updated',
      'Ваш номер телефону в MapMeet змінено',
    ),
    body: layout({
      title: say('Your phone number was updated', 'Ваш номер телефону оновлено'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('The phone number of your MapMeet account was updated.', 'Номер телефону вашого акаунта MapMeet було оновлено.')} ${ifYou}`,
        ),
        // Supabase stores numbers without the "+". The old one is empty
        // the first time somebody adds a number.
        facts([
          account,
          [say('Previous number', 'Попередній номер'), '+{{ .OldPhone }}', '.OldPhone'],
          [say('New number', 'Новий номер'), '+{{ .Phone }}', '.Phone'],
        ]),
        steps(wasntYou, [forgot, tellUs]),
      ],
      note: [why],
    }),
  },
  {
    slug: 'sign-in-method-linked',
    subject: subject(
      'A new sign-in method was connected to your MapMeet account',
      'До вашого акаунта MapMeet додано новий спосіб входу',
    ),
    body: layout({
      title: say('A new sign-in method was connected', 'Додано новий спосіб входу'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('There is now one more way to sign in to your MapMeet account.', 'Тепер у ваш акаунт MapMeet можна увійти ще одним способом.')} ${ifYou}`,
        ),
        facts([account, [say('New sign-in method', 'Новий спосіб входу'), provider]]),
        steps(wasntYou, [forgot, tellUs]),
      ],
      note: [why],
    }),
  },
  {
    slug: 'sign-in-method-removed',
    subject: subject(
      'A sign-in method was removed from your MapMeet account',
      'З вашого акаунта MapMeet вилучено спосіб входу',
    ),
    body: layout({
      title: say('A sign-in method was removed', 'Спосіб входу вилучено'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('The method below no longer signs you in to MapMeet. Check that you still have another way in, such as your email and password.', 'Спосіб, указаний нижче, більше не дає увійти в MapMeet. Перевірте, чи маєте інший, наприклад пошту й пароль.')} ${ifYou}`,
        ),
        facts([
          account,
          [say('Removed sign-in method', 'Вилучений спосіб входу'), provider],
        ]),
        steps(wasntYou, [forgot, tellUs]),
      ],
      note: [why],
    }),
  },
  {
    slug: 'mfa-method-added',
    subject: subject(
      'A new security verification method was added',
      'Додано новий спосіб підтвердження входу',
    ),
    body: layout({
      title: say('A verification method was added', 'Додано спосіб підтвердження'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('A new verification method was added to your MapMeet account. It is an extra check, on top of your password.', 'До вашого акаунта MapMeet додано новий спосіб підтвердження. Це додаткова перевірка, крім пароля.')} ${ifYou}`,
        ),
        facts([
          account,
          [say('New verification method', 'Новий спосіб підтвердження'), factor],
        ]),
        steps(wasntYou, [forgot, tellUs]),
      ],
      note: [why],
    }),
  },
  {
    slug: 'mfa-method-removed',
    subject: subject(
      'A security verification method was removed',
      'Вилучено спосіб підтвердження входу',
    ),
    body: layout({
      title: say('A verification method was removed', 'Спосіб підтвердження вилучено'),
      preview: say(
        "If this wasn't you, here is what to do.",
        'Якщо це були не ви, ось що робити.',
      ),
      content: [
        paragraph(
          `${say('The verification method below no longer protects your MapMeet account.', 'Спосіб підтвердження, указаний нижче, більше не захищає ваш акаунт MapMeet.')} ${ifYou}`,
        ),
        facts([
          account,
          [say('Removed verification method', 'Вилучений спосіб підтвердження'), factor],
        ]),
        steps(wasntYou, [forgot, tellUs]),
      ],
      note: [why],
    }),
  },
];
