// The one design behind every MapMeet email.
//
// Emails are not web pages. What that means here:
//
// · Layout is tables and inline styles, because Outlook ignores the rest.
// · There are no `<!--[if mso]>` blocks. Supabase renders these files with
//   Go's html/template, which removes every HTML comment before sending, so
//   an Outlook-only block would silently vanish.
// · Colours come from the app's own palette and are written out in full.
//   The <style> block only adds dark mode and narrower margins, so a mail
//   app that drops it still shows the light design intact.
// · The logo is the only picture. The name beside it is real text, so
//   nothing is lost when pictures are blocked.
import { createRequire } from 'node:module';

const { light, dark } = createRequire(import.meta.url)('../../../theme/palette.js');

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** Published as the support address on the website's legal pages. */
export const SUPPORT = 'artem.liaskovets@gmail.com';

/** Both languages of one piece of text. The app writes its language into
 *  the account when somebody signs up; anyone without one gets English. */
export const say = (en, uk) => `{{ if $uk }}${uk}{{ else }}${en}{{ end }}`;

/** The same choice for a subject line, which can't see `$uk`. */
export const subject = (en, uk) =>
  `{{ if eq (printf "%v" .Data.locale) "uk" }}${uk}{{ else }}${en}{{ end }}`;

export const paragraph = (html) =>
  `<p class="mm-body" style="margin:0 0 20px;font-size:16px;line-height:24px;color:${light.textSecondary}">${html}</p>`;

export const small = (html) =>
  `<p class="mm-small" style="margin:0 0 12px;font-size:14px;line-height:20px;color:${light.textTertiary}">${html}</p>`;

export const strong = (html) =>
  `<strong class="mm-text" style="font-weight:600;color:${light.text}">${html}</strong>`;

export const link = (href, html) =>
  `<a class="mm-link" href="${href}" style="color:${light.brandText};text-decoration:underline">${html}</a>`;

export const support = () => link(`mailto:${SUPPORT}`, SUPPORT);

/** A 52-point capsule, as in the app. The colour sits on the cell as well
 *  as the link, and the padding is repeated for Outlook, which ignores
 *  padding on links. */
export const button = (href, label) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr>
<td class="mm-button" align="center" bgcolor="${light.brandFill}" style="background-color:${light.brandFill};border-radius:26px;mso-padding-alt:14px 24px">
<a href="${href}" style="display:block;padding:14px 24px;border-radius:26px;font-family:${FONT};font-size:17px;line-height:24px;font-weight:600;color:#FFFFFF;text-align:center;text-decoration:none"><span style="color:#FFFFFF">${label}</span></a>
</td></tr></table>`;

const panel = (inner, padding = '16px 18px') => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr>
<td class="mm-panel" bgcolor="${light.page}" style="background-color:${light.page};border-radius:14px;padding:${padding}">${inner}</td></tr></table>`;

/** The code to type in. One tap selects all of it, and there are no spaces
 *  in it, so it can be copied straight into the app. */
export const code = () =>
  panel(
    `<p class="mm-text" style="margin:0;font-size:32px;line-height:40px;font-weight:700;letter-spacing:4px;text-align:center;color:${light.text};-webkit-user-select:all;user-select:all">{{ .Token }}</p>`,
    '16px 8px',
  );

/** Label over value, one under the other so that long addresses fit.
 *  `when` hides a row whose value may be missing. */
export const facts = (rows) =>
  panel(
    rows
      .map(([label, value, when], i) => {
        const row = `<p class="mm-small" style="margin:${i ? '12px' : '0'} 0 0;font-size:13px;line-height:18px;color:${light.textTertiary}">${label}</p><p class="mm-text" style="margin:0;font-size:16px;line-height:22px;font-weight:600;color:${light.text};word-break:break-word">${value}</p>`;
        return when ? `{{ if ${when} }}${row}{{ end }}` : row;
      })
      .join(''),
  );

/** Numbered steps, set as text because list markers differ between apps. */
export const steps = (title, items) =>
  panel(
    `<p class="mm-text" style="margin:0 0 8px;font-size:16px;line-height:22px;font-weight:600;color:${light.text}">${title}</p>` +
      items
        .map(
          (item, i) =>
            `<p class="mm-body" style="margin:${i ? '8px' : '0'} 0 0;font-size:15px;line-height:21px;color:${light.textSecondary}">${items.length > 1 ? `${i + 1}. ` : ''}${item}</p>`,
        )
        .join(''),
  );

const STYLE = `
:root{color-scheme:light dark;supported-color-schemes:light dark}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media (max-width:520px){
.mm-outer{padding:20px 12px!important}
.mm-wrap{width:100%!important}
.mm-card{padding:28px 20px 12px!important}
}
@media (prefers-color-scheme:dark){
.mm-page{background-color:${dark.page}!important}
.mm-card{background-color:${dark.card}!important}
.mm-panel{background-color:${dark.sunken}!important}
.mm-button{background-color:${dark.brandFill}!important}
.mm-text{color:${dark.text}!important}
.mm-body{color:${dark.textSecondary}!important}
.mm-small{color:${dark.textTertiary}!important}
.mm-link{color:${dark.brandText}!important}
.mm-line{border-top-color:${dark.sunken}!important}
}`.trim();

/** Wraps one email's content in the header, card and footer they share.
 *
 *  `preview` is the line inboxes show after the subject. `note` is the
 *  quiet text under the card's divider: how long the link lasts, and what
 *  to do about a message nobody asked for. */
export function layout({ setup = '', title, preview, content, note }) {
  return `{{- $uk := eq (printf "%v" .Data.locale) "uk" -}}${setup}
<!doctype html>
<html lang="{{ if $uk }}uk{{ else }}en{{ end }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${title}</title>
<style>
${STYLE}
</style>
</head>
<body class="mm-page" style="margin:0;padding:0;width:100%;background-color:${light.page};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${light.page};mso-hide:all">${preview}</div>
<table class="mm-page" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${light.page}" style="width:100%;table-layout:fixed;background-color:${light.page}"><tr>
<td class="mm-outer" align="center" style="padding:32px 16px;font-family:${FONT}">
<table class="mm-wrap" role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" align="center" style="width:480px;max-width:100%;margin:0 auto;text-align:left"><tr>
<td style="padding:0 4px 20px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="48" style="width:48px"><img src="{{ .SiteURL }}/email/logo.png" width="48" height="48" alt="" style="display:block;width:48px;height:48px;border:0"></td>
<td class="mm-text" style="padding-left:12px;font-family:${FONT};font-size:20px;line-height:26px;font-weight:700;color:${light.text}">MapMeet</td>
</tr></table>
</td></tr><tr>
<td class="mm-card" bgcolor="${light.card}" style="background-color:${light.card};border-radius:20px;padding:32px 28px 16px;font-family:${FONT}">
<h1 class="mm-text" style="margin:0 0 12px;font-size:26px;line-height:32px;font-weight:700;color:${light.text}">${title}</h1>
${content.join('\n')}
<div class="mm-line" style="margin:4px 0 0;padding:16px 0 0;border-top:1px solid ${light.sunken}">
${note.map(small).join('\n')}
</div>
</td></tr><tr>
<td class="mm-small" style="padding:20px 4px 0;font-family:${FONT};font-size:13px;line-height:19px;color:${light.textTertiary}">${say('Questions? Write to', 'Є питання? Пишіть на')} ${support()}<br>&copy; AlyaskaTeam &middot; MapMeet</td>
</tr></table>
</td></tr></table>
</body>
</html>
`;
}
