using System.Globalization;
using System.Net;

namespace Piletimyyk.Api.Services.Email;

/* The frame every SitSmart e-mail shares (Ink Purple page, logo on a light plate, one Lavender
   Mist card, a small footer) and the formatting helpers. Tables and inline styles, because e-mail
   clients ignore most CSS. Callers HTML-encode their own values with Encode. */
public static class EmailLayout
{
    public const string Ink = "#1C0F26";
    public const string Royal = "#4B2465";
    public const string Ruby = "#E0457B";
    public const string Mist = "#F7F2FA";
    public const string Muted = "#B3A1CC";

    // Spelled out so the e-mail doesn't depend on the server having Estonian culture data.
    private static readonly string[] Weekdays =
        ["pühapäev", "esmaspäev", "teisipäev", "kolmapäev", "neljapäev", "reede", "laupäev"];

    private static readonly string[] Months =
        ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];

    /* A whole e-mail: the heading and intro (plain text, encoded here), then bodyHtml (already
       HTML) inside the card. siteUrl: Email:SiteUrl, for the logo; empty = a text logo. */
    public static string Page(string siteUrl, string heading, string intro, string bodyHtml)
    {
        return $"""
            <!DOCTYPE html>
            <html lang="et">
            <head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SitSmart</title></head>
            <body style="margin:0;padding:0;background:{Ink};font-family:Arial,Helvetica,sans-serif;color:{Ink};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{Ink};">
            <tr><td align="center" style="padding:24px 12px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
            <tr><td style="padding:0 0 20px;">{Logo(siteUrl)}</td></tr>
            <tr><td style="background:{Mist};border-radius:16px;padding:28px 24px;">
            <h1 style="margin:0 0 8px;font-size:24px;line-height:1.3;color:{Ink};">{Encode(heading)}</h1>
            <p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:{Royal};">{Encode(intro)}</p>
            {bodyHtml}
            </td></tr>
            <tr><td style="padding:20px 8px 0;font-size:12px;line-height:1.5;color:{Muted};text-align:center;">SitSmart · piletid istekoha valikuga. See kiri saadeti automaatselt, ära sellele vasta.</td></tr>
            </table>
            </td></tr>
            </table>
            </body>
            </html>
            """;
    }

    // The logo has dark letters, so it sits on a light plate, like in the site's header.
    private static string Logo(string siteUrl)
    {
        siteUrl = siteUrl.TrimEnd('/');
        if (siteUrl.Length == 0)
        {
            return $"""<span style="font-size:28px;font-weight:bold;color:{Ruby};">SitSmart</span>""";
        }

        return $"""<a href="{Encode(siteUrl)}/" style="display:inline-block;background:{Mist};border-radius:12px;padding:0 4px;"><img src="{Encode(siteUrl)}/img/Sitsmart_logo.png" alt="SitSmart" width="240" style="display:block;width:240px;height:auto;border:0;"></a>""";
    }

    // A white block with a Light Ruby frame, for one ticket or one event.
    public static string FramedBlockStart =>
        $"""<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#FFFFFF;border:2px solid {Ruby};border-radius:14px;">""";

    // "Saal   Komöödiaklubi" in a two-column details table.
    public static string DetailRow(string label, string value) =>
        $"""<tr><td style="padding:2px 16px 2px 0;color:{Royal};">{Encode(label)}</td><td style="padding:2px 0;font-weight:bold;">{Encode(value)}</td></tr>""";

    // A note with a Light Ruby bar on the left (arrival advice, refund amount).
    public static string Note(string text) =>
        $"""<p style="margin:14px 0 0;padding:8px 12px;border-left:4px solid {Ruby};background:{Mist};font-size:14px;line-height:1.5;color:{Ink};">{Encode(text)}</p>""";

    // A small Royal Purple paragraph under the blocks.
    public static string SmallText(string text) =>
        $"""<p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:{Royal};">{Encode(text)}</p>""";

    // ---- Formatting (same output as the client's utils/format.ts) ----

    // "Reede, 4. detsember 2026"
    public static string LongDate(DateTime local)
    {
        var weekday = Weekdays[(int)local.DayOfWeek];
        return $"{char.ToUpperInvariant(weekday[0])}{weekday[1..]}, {local.Day}. {Months[local.Month - 1]} {local.Year}";
    }

    // "19:00", whatever the server's culture uses as a time separator.
    public static string Time(DateTime local) => local.ToString("HH':'mm", CultureInfo.InvariantCulture);

    // "12,00 €"
    public static string Price(decimal price) =>
        price.ToString("0.00", CultureInfo.InvariantCulture).Replace('.', ',') + " €";

    // 1 → A, 26 → Z, 27 → AA, like rowLabel() in the client.
    public static string RowLabel(int row)
    {
        var label = string.Empty;
        for (var n = row; n > 0; n = (n - 1) / 26)
        {
            label = (char)('A' + (n - 1) % 26) + label;
        }
        return label;
    }

    public static string Encode(string value) => WebUtility.HtmlEncode(value);
}
