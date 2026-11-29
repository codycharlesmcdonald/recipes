/* Credit: the words of the guide. Learn, Protect and Fix errors are drawn from this file, and so are the plain
   explanations on Scores, Reports and Utilization. Nothing in here is markup; every string is put on the page
   as plain text.

   Every sentence rests on checked items in notes/research-*.md (VERIFIED or CORRECTED only). The comment after
   each block names them: "reports F8" is item F8 in notes/research-reports.md, and so on for freeze, disputes,
   models and questions. A sentence with no checked item behind it is left out and listed in notes/gaps.md.

   The shape, so it can be filled without reading the app:

   disclaimer   One plain line shown at the foot of Learn, Protect and Fix errors.

   pages        One entry for each page: learn, protect, fix (whole pages), and reports, utilization, scores
                (the explanations that sit on those pages). The six names are fixed. Each page has
                  title     the page heading (learn, protect and fix only)
                  intro     one short paragraph under the heading, or "" for none
                  sections  a list; each section is { id, title, blocks }
                              id      lower case letters, digits and dashes; it becomes the address
                                      #learn/the-id, so keep it once it is public
                              title   the section heading, sentence case
                              blocks  a list of the blocks below, drawn in order
                On reports the section ids "free-reports" and "what-to-check" are fixed, on utilization
                "which-balance", and on scores "free-score": the pages place those sections by id.

   blocks       { kind: "p", text: "One paragraph." }

                { kind: "list", items: ["A point.", "Another point."] }
                { kind: "list", ordered: true, items: ["First step.", "Second step."] }
                { kind: "list", items: [{ term: "A name", text: "What it means or what moves it." }] }
                    A list of plain points, of numbered steps (ordered: true), or of named things, each with
                    its own line of explanation. One list can mix strings and { term, text }.

                { kind: "qa", q: "The question, as people ask it?", a: ["First paragraph.", "Second."], sources: ["link-id"] }
                    A question that opens to show its answer. sources lists link ids from official.js; an
                    answer that states a rule, a number of days or years, or a percentage must name at least one.

                { kind: "source", links: ["link-id", "another-id"] }
                { kind: "source", lead: "Official site", links: ["link-id"] }
                    A line that names where the words above come from: "Source: " and the links, by id from
                    official.js. lead changes the word in front.

                { kind: "contacts", job: "freeze" }
                    Each bureau's page, phone and mailing address for one job (freeze, fraudAlert or dispute),
                    drawn from official.js. A phone or an address that official.js leaves out gets no row, so
                    the words around this block should not promise one.

                { kind: "bands", model: "fico8" }
                    The maker's bands for one model (an id from official.js), drawn from official.js with the
                    maker named and the model's source link.

   letter       The fixed words of the dispute letter on Fix errors. The person's name, address and their own
                two paragraphs are typed into the form and never saved; the bureau's address comes from
                official.js. blanks are lines the bureau may want that the app never asks for: each is drawn
                as a label and an empty rule to fill in by hand.
*/
window.CreditGuide = {
  disclaimer: "This is general information. It isn't financial or legal advice.",

  pages: {
    learn: {
      title: "Learn",
      intro: "How a score is put together, why yours isn't the same everywhere, what the bands mean, and plain answers to the questions people ask most. Each answer links to the page it comes from.",
      sections: [
        {
          id: "factors",
          title: "What goes into a score",
          blocks: [
            { kind: "p", text: "A score is worked out from what's in one credit report. FICO says its scores don't use your income, your age or where you live. A VantageScore is figured the same way, by the bureau, from the file that bureau keeps." },   // models F4, F32
            { kind: "p", text: "FICO groups what it looks at into five parts. The share beside each is for people in general, and FICO says the weight can differ from person to person." },   // models F25, F31
            { kind: "list", items: [
              { term: "Payment history, 35 percent", text: "Whether you've paid past accounts on time. Paying every bill on time is what helps here." },   // models F26; questions F136
              { term: "Amounts owed, 30 percent", text: "How much you owe in all and how much of your available credit you're using. Lower card balances help." },   // models F27, F33, F120
              { term: "Length of credit history, 15 percent", text: "The age of your oldest account, your newest account and the average of all of them. A new account lowers the average." },   // models F28, F34, F38
              { term: "New credit, 10 percent", text: "Accounts you opened lately and recent applications. Opening several accounts in a short time reads as higher risk." },   // models F30, F36, F37
              { term: "Credit mix, 10 percent", text: "The kinds of credit you have, such as cards, store accounts, installment loans and a mortgage. FICO says you don't need one of each." }   // models F29, F35
            ] },
            { kind: "source", links: ["fico-whats-in"] },   // models L1
            { kind: "p", text: "VantageScore splits it into six parts. These weights come from its consumer guide of June 26, 2025, for VantageScore 3.0 and then 4.0." },   // models F45 to F48
            { kind: "list", items: [
              { term: "Payment history, 40 and 41 percent", text: "Whether you pay on time. VantageScore ranks it first." },   // models F39, F40, F45, F47
              { term: "Depth of credit, 21 and 20 percent", text: "How old your accounts are and the kinds of accounts you use." },   // models F45, F47, F50
              { term: "Credit utilization, 20 and 20 percent", text: "How much of your card limits you're using. VantageScore says using more than 30 percent of your limits is likely to hurt." },   // models F45, F47, F124, F129
              { term: "Balances, 11 and 6 percent", text: "The total you still owe on all your accounts, current and past due." },   // models F46, F48, F52
              { term: "Recent credit, 5 and 11 percent", text: "Accounts you opened lately and the hard inquiries on your report." },   // models F46, F48, F51
              { term: "Available credit, 3 and 2 percent", text: "How much unused credit you have on cards and other revolving accounts." }   // models F46, F48, F53
            ] },
            { kind: "source", links: ["vantage-guide", "vantage-how"] }   // models L23, L21
          ]
        },
        {
          id: "why-scores-differ",
          title: "Why scores differ",
          blocks: [
            { kind: "p", text: "Each bureau keeps its own file on you. Lenders don't all report to all three bureaus, and some report to one bureau before another, so the same model can give a different number at each one. A score also depends on the day it's worked out." },   // models F74, F76, F77; reports F69
            { kind: "p", text: "Lenders also use different scores for different kinds of credit, so a card score can differ from a home loan score. VantageScore says you have a separate score for each of your three reports, in both 3.0 and 4.0. A free score from an app may be a different model or bureau from the one a lender uses, so a gap between them is normal." },   // models F75, F78; reports F95
            { kind: "p", text: "Home loans are changing. As of November 29, 2026, the FHFA says lenders selling loans to Fannie Mae or Freddie Mac may use either Classic FICO or VantageScore 4.0. FICO 10T is approved but can't yet be used for those loans." },   // models F91, F94
            { kind: "source", links: ["fico-credit-scores", "cfpb-what-score", "vantage-guide", "cfpb-no-score", "fhfa-scores"] }   // models L3, L33, L23, L43; reports L19
          ]
        },
        {
          id: "bands",
          title: "The bands",
          blocks: [
            { kind: "p", text: "A band is the name a score maker gives a range of scores. FICO and VantageScore draw their lines in different places, so the same 670 is Good to FICO and Prime to VantageScore. Each lender sets its own cutoffs, and FICO says no one minimum score applies everywhere." },   // models F56 to F63
            { kind: "p", text: "FICO uses the same five bands for its base scores, including FICO Score 8, 9 and 10. VantageScore uses the same four tiers for 3.0 and 4.0." },   // models F14, F61, A4
            { kind: "bands", model: "fico8" },
            { kind: "bands", model: "vantage3" }
          ]
        },
        {
          id: "questions",
          title: "Questions people ask",
          blocks: [
            { kind: "qa",
              q: "How long does a late payment stay on my report?",
              a: ["Most negative items can stay for seven years. Equifax keeps a late payment for up to 7 years from the missed payment, even after you catch up. On-time payments can stay longer than seven years."],
              sources: ["cfpb-how-long", "equifax-how-long"] },   // questions F2, F3, F4
            { kind: "qa",
              q: "How long does a collection stay, and does paying it take it off?",
              a: ["Equifax says a collection stays for up to 7 years from the first missed payment. Paying it doesn't take it off. TransUnion says the same up to seven years applies paid or unpaid."],
              sources: ["equifax-how-long", "transunion-how-long"] },   // questions F7, F8, F9
            { kind: "qa",
              q: "How long does a bankruptcy stay?",
              a: ["The CFPB says up to 10 years, which is the most the law allows. Equifax, Experian and TransUnion keep a Chapter 7 for 10 years from the filing date and take a completed Chapter 13 off after 7 years from filing. TransUnion keeps a Chapter 13 for 10 years if the plan wasn't completed."],
              sources: ["cfpb-bankruptcy", "equifax-how-long", "experian-how-long", "transunion-bankruptcy"] },   // questions F13 to F18 (F17 CORRECTED)
            { kind: "qa",
              q: "How long do hard inquiries stay, and how much do they cost?",
              a: ["A hard inquiry stays on your report for up to two years, and FICO Scores count it for one year. FICO says one more inquiry takes less than five points off for most people. It can cost more if you have few accounts or a short history."],
              sources: ["fico-inquiries"] },   // questions F21, F22, F190; models F141
            { kind: "qa",
              q: "Does medical debt show up on my credit report?",
              a: ["Less than it used to. Since July 1, 2022 the three bureaus leave off medical collections that are paid, and since April 2023 those under $500. An unpaid medical collection over $500 can still appear once it's about a year old.", "VantageScore 3.0 and 4.0 don't count any medical collections. FICO still counts unpaid ones over $500, with less weight in FICO Score 9 and 10."],
              sources: ["cfpb-medical", "fico-collections"] },   // questions F35 to F39, F48, F49; models F115, F117 (CORRECTED)
            { kind: "qa",
              q: "Didn't the CFPB ban medical debt from credit reports?",
              a: ["The CFPB made a rule in January 2025 that would have done that, but a federal court vacated it on July 11, 2025 and it never took effect. As of November 29, 2026 the limits that apply are the bureaus' own. Some states have their own rules, and whether they hold is being fought over."],
              sources: ["cfpb-medical-rule"] },   // questions F40 to F45; questions notes, in flux
            { kind: "qa",
              q: "Does checking my own credit hurt my score?",
              a: ["No. Checking your own report or score is a soft inquiry, and soft inquiries don't affect your scores."],
              sources: ["cfpb-check-own", "cfpb-inquiry"] },   // questions F186, F193
            { kind: "qa",
              q: "Will closing a credit card hurt my score?",
              a: ["It can. Closing a card removes its limit from your total, so you're using a bigger share of the credit you have left. The CFPB says closing one can still make sense, for example when it has an annual fee, and any drop may be small or short. FICO says closing a card won't raise a FICO Score."],
              sources: ["cfpb-closing", "fico-closing"] },   // questions F73, F74, F75
            { kind: "qa",
              q: "Do I need to carry a balance to build credit?",
              a: ["No. The CFPB says you don't need to carry a balance to get a good score. Paying the full balance each month helps your score most and keeps interest as low as it can be."],
              sources: ["cfpb-good-score"] },   // questions F68, F69
            { kind: "qa",
              q: "How much of my credit limit should I use?",
              a: ["Neither FICO nor VantageScore publishes a cutoff the score uses. Lower is better. The CFPB says many experts suggest staying under 30 percent of your total limit, and people with the highest scores often use under 10 percent."],
              sources: ["fico-utilization-blog", "cfpb-good-score"] },   // models F119; questions F70, F71
            { kind: "qa",
              q: "Does paying off a collection raise my score?",
              a: ["It depends on the model. FICO Score 9, FICO Score 10 and VantageScore ignore a collection reported as paid. FICO Score 8, the version lenders use most, can still count it. FICO says paying can raise a score, lower it or leave it the same."],
              sources: ["fico-collections", "fico-versions", "vantage-mortgage-faq"] },   // models F8, F105, F106, F111; questions F112, F114
            { kind: "qa",
              q: "Can I get accurate negative information taken off?",
              a: ["Generally no, until its time is up. Nobody has a right to have accurate information removed, and what you can make a bureau fix is errors, for free. A goodwill letter asks a creditor to remove a late payment as a favor, and Experian says it doesn't always work."],
              sources: ["cfpb-remove-accurate", "experian-goodwill"] },   // questions F105, F106, F115
            { kind: "qa",
              q: "Are credit repair companies worth paying?",
              a: ["The FTC says anything they can legally do, you can do yourself for little or no cost. By law they can't take any money until the work is done, and you can cancel within three business days of signing. Be wary of one that tells you not to contact the bureaus or to dispute things you know are right."],
              sources: ["ftc-fixing-credit", "cfpb-repair-scam"] },   // questions F137, F138, F139, F145, F148
            { kind: "qa",
              q: "How do I build credit from nothing?",
              a: ["The CFPB names three ways to start: a secured card, a credit builder loan and a store card. Paying with a debit card or cash doesn't build credit. For a FICO Score you need an account open at least six months and an account reported in the last six months."],
              sources: ["cfpb-build", "fico-requirements"] },   // questions F79, F125, F131, F132
            { kind: "qa",
              q: "How long does it take to build or rebuild credit?",
              a: ["No official page gives a number of months. The FTC says it takes time, and the way to do it is to pay on time, month after month. FICO says negative items count for less as they get older."],
              sources: ["ftc-fixing-credit", "fico-negative-age"] },   // questions F134, F135
            { kind: "qa",
              q: "Can I build credit as an authorized user?",
              a: ["Card companies usually report authorized users, so the card can show on your report. FICO says it can help or hurt your score, depending on how the account is run. You generally aren't responsible for the debt, and you can ask to be taken off."],
              sources: ["cfpb-authorized-user", "fico-authorized-user"] },   // questions F94, F95, F96, F98
            { kind: "qa",
              q: "Does buy now, pay later affect my credit?",
              a: ["It may. Most of these loans don't need a hard inquiry, and your payments may not be reported. As of November 29, 2026, TransUnion shares some of this data with lenders but its scores don't use it, and FICO says it isn't in FICO Scores for now. An unpaid balance can go to collections and show on your report."],
              sources: ["cfpb-bnpl", "transunion-bnpl", "fico-bnpl", "experian-bnpl"] },   // questions F51, F52, F53, F57, F60
            { kind: "qa",
              q: "Does paying rent build credit?",
              a: ["Only if it's reported. The CFPB says to ask your landlord whether they use a rent reporting program and whether it costs anything. FICO Score 9 and VantageScore count rent when it's reported, and late rent can hurt your credit."],
              sources: ["cfpb-rent", "fico-versions", "vantage-mortgage-faq"] },   // questions F61, F62, F66, F67
            { kind: "qa",
              q: "Do utility and phone bills count?",
              a: ["Most utility companies don't report on-time payments to the three bureaus. An unpaid bill that goes to a collection agency will most likely show up on your reports."],
              sources: ["cfpb-utilities"] },   // questions F63, F64
            { kind: "qa",
              q: "Will shopping around for a loan hurt my score?",
              a: ["Several checks for the same kind of loan within 14 to 45 days usually count as one. Older FICO versions use 14 days, so finishing within 14 days is the safe window. Each credit card application counts on its own."],
              sources: ["cfpb-rate-shopping", "fico-inquiries"] },   // questions F187, F188; models F147
            { kind: "qa",
              q: "Do I have to lift a freeze to apply for credit?",
              a: ["Yes, because many lenders check your credit before they approve you. A freeze doesn't affect your score. Lifted online or by phone, it comes off within one hour."],
              sources: ["ftc-understanding", "cfpb-freeze"] },   // questions F192 (CORRECTED), F215
            { kind: "qa",
              q: "Can an employer check my credit?",
              a: ["Only with your written permission. The check is a soft inquiry and doesn't affect your scores. Before turning you down because of the report, the employer has to give you a copy and a summary of your rights. Some cities and states limit these checks further."],
              sources: ["cfpb-employers", "ftc-employer", "cfpb-inquiry"] },   // questions F176, F177, F179, F180, F182
            { kind: "qa",
              q: "Does my spouse's credit affect mine?",
              a: ["Your spouse's score doesn't change yours, and getting married doesn't merge your reports. A joint account shows on both, and when you apply together the lender looks at both scores."],
              sources: ["cfpb-spouse", "equifax-marriage"] },   // questions F85, F86, F87, F88
            { kind: "qa",
              q: "What can't a score look at?",
              a: ["FICO Scores don't consider race, color, religion, national origin, sex or marital status, and the FTC says lenders can't consider them either. FICO Scores also leave out your age, salary, job and employer, though a lender may ask about some of these."],
              sources: ["fico-not-in-score", "ftc-credit-scores"] },   // questions F170, F171, F172, F214
            { kind: "qa",
              q: "Is my income on my credit report?",
              a: ["No. Experian says reports don't include your income, your bank balances or your credit scores."],
              sources: ["experian-not-included"] },   // questions F77, F78
            { kind: "qa",
              q: "Can a debt collector report a debt without telling me?",
              a: ["No. The CFPB says a collector has to contact you first, and if it writes, wait about 14 days before it reports the debt to a bureau."],
              sources: ["cfpb-collector-report"] },   // questions F116
            { kind: "qa",
              q: "My debt is too old to sue on. Is it off my report?",
              a: ["Those are two different clocks. The time a collector has to sue is set by your state, mostly three to six years. A debt can be too old to sue on and still be on your report until it's seven years old. In some states a payment on an old debt restarts the time to sue."],
              sources: ["cfpb-old-debts", "ftc-debt-collection"] },   // questions F117, F118, F120, F121
            { kind: "qa",
              q: "Should I cosign a loan?",
              a: ["Cosigning makes you responsible for the debt if the borrower doesn't pay. The lender can report it as your debt, and the borrower's late payments can show on your report. The FTC says lenders aren't likely to release a cosigner later."],
              sources: ["ftc-cosigning"] },   // questions F99, F100, F103
            { kind: "qa",
              q: "Can credit counseling help?",
              a: ["Credit counselors are usually nonprofits that help with a budget and can set up a debt management plan, which can take 48 months or more. Being a nonprofit doesn't make a service free or safe, so check it with your state attorney general first."],
              sources: ["cfpb-counseling", "ftc-get-out-debt"] },   // questions F153, F157, F159, F160
            { kind: "qa",
              q: "Is debt settlement a good idea?",
              a: ["The CFPB warns it can leave you deeper in debt. These programs often tell you to stop paying your creditors, which is likely to hurt your report and score. A settlement company can't charge you before it settles a debt, and forgiven debt can count as taxable income."],
              sources: ["cfpb-debt-relief", "ftc-get-out-debt"] },   // questions F162, F163, F164, F166
            { kind: "qa",
              q: "How often does my score update?",
              a: ["Equifax says lenders report to it once a month, each on its own day, and scores usually update at least once a month. A score can only move after the bureau has the change."],
              sources: ["equifax-score-updates"] },   // models F158, F159, F160
            { kind: "qa",
              q: "Will disputing an error hurt my score?",
              a: ["Experian says filing a dispute doesn't affect your scores. A change to your report that comes out of it might."],
              sources: ["experian-dispute"] }   // disputes F197
          ]
        }
      ]
    },

    protect: {
      title: "Protect",
      intro: "Ways to keep someone else from using your credit, and what to do if they already have. All of these are free.",
      sections: [
        {
          id: "freeze",
          title: "Freeze your credit",
          blocks: [
            { kind: "p", text: "A freeze stops new lenders from seeing your credit file, so nobody can open new credit in your name. That includes you until you lift it. It's free to place and to lift, it doesn't change your score, and anyone can place one at any time. It stays until you lift it." },   // freeze F1, F2, F3, F4, F7, F8
            { kind: "p", text: "Companies you already have accounts with, some government agencies and monitoring services you signed up for can still see your file. A freeze doesn't stop prescreened offers, and some landlords, employers or insurers may ask you to lift it." },   // freeze F12, F15, F16; freeze notes, in flux
            { kind: "list", ordered: true, items: [
              "Freeze at each of the three bureaus. One bureau doesn't tell the others.",
              "Use each bureau's page below. Each will ask for details to confirm it's you.",
              "Placed online or by phone, a freeze is on within one business day. By mail it takes up to three business days after the bureau gets your letter.",
              "Keep the confirmation each bureau sends. It explains how to lift the freeze.",
              "Before you apply for credit, ask the lender which bureau it checks, and lift the freeze there for the days you choose. Online or by phone, a lift takes effect within one hour."
            ] },   // freeze F9, F10, F18 to F21, F23, F24, F25
            { kind: "contacts", job: "freeze" },
            { kind: "p", text: "Where official pages give different phone numbers for the same bureau, only the bureau's own page is shown." },   // freeze notes, in flux; questions notes, second reader
            { kind: "source", links: ["cfpb-freeze", "ftc-freezes-alerts"] }   // freeze L40, L23
          ]
        },
        {
          id: "fraud-alerts",
          title: "Fraud alerts",
          blocks: [
            { kind: "p", text: "A fraud alert asks businesses to check it's really you before they open new credit. It doesn't block anyone from seeing your report, and you can have one and a freeze at the same time. Contact one bureau and it must tell the other two. To remove an alert, you ask each bureau yourself." },   // freeze F56, F57, F68, F69, F70
            { kind: "list", items: [
              { term: "Initial alert", text: "Free, lasts one year and can be renewed. Anyone who thinks they may be a victim of identity theft can place one, and it lets you get a free copy of your report from each bureau." },   // freeze F58, F75
              { term: "Extended alert", text: "Free and lasts seven years. It's for people whose identity was stolen and who have an FTC identity theft report or a police report." },   // freeze F61, F62
              { term: "Active duty alert", text: "Free, for servicemembers on active duty. It lasts one year and can be renewed for the length of a deployment." }   // freeze F65
            ] },
            { kind: "contacts", job: "fraudAlert" },
            { kind: "source", links: ["ftc-freezes-alerts", "cfpb-identity-theft"] }   // freeze L23, L41
          ]
        },
        {
          id: "identity-theft",
          title: "If your identity was stolen",
          blocks: [
            { kind: "p", text: "First, call the fraud department of each company where you know fraud happened and ask them to close or freeze those accounts." },   // freeze F92
            { kind: "list", ordered: true, items: [
              "Place a free one-year fraud alert with one bureau, and get your free credit reports.",
              "Report it to the FTC at IdentityTheft.gov or at 1-877-438-4338. You get an Identity Theft Report and a recovery plan. In the FTC's steps a police report is optional.",
              "Close accounts opened in your name, get bogus charges removed, and correct your credit reports.",
              "If identity theft put items on your report, ask each bureau to block them. Send your Identity Theft Report, proof of who you are and a letter naming the items. The bureau must block them within four business days.",
              "Think about an extended fraud alert or a freeze, and check your reports often."
            ] },   // freeze F93, F94, F95, F99, F104, F105; freeze C19
            { kind: "source", lead: "Official site", links: ["identity-theft", "identity-theft-steps"] },   // freeze L31, L32
            { kind: "source", links: ["cfpb-identity-theft"] }   // freeze L41
          ]
        },
        {
          id: "opt-out",
          title: "Opt out of prescreened offers",
          blocks: [
            { kind: "p", text: "Prescreened offers are credit and insurance offers built from the bureaus' lists. Being prescreened doesn't hurt your score. Opting out stops offers made from those lists, though companies you already deal with can still mail you." },   // freeze F111, F118, F119
            { kind: "p", text: "Opt out at OptOutPrescreen.com or by calling 1-888-5-OPT-OUT (1-888-567-8688). Online or by phone it lasts five years. To make it permanent, you sign and mail the form the site gives you. The site asks for your Social Security number and date of birth, which this app never does. Requests are handled within five days, and offers already on the way can keep coming for a few weeks." },   // freeze F113 to F116, C29
            { kind: "source", lead: "Official site", links: ["opt-out"] },   // freeze L38
            { kind: "source", links: ["ftc-prescreened"] }   // freeze L25
          ]
        }
      ]
    },

    fix: {
      title: "Fix errors",
      intro: "How to get a mistake on your credit report corrected, and a letter you can print and send. Disputing is free, and you can do it yourself.",
      sections: [
        {
          id: "how-it-works",
          title: "How a dispute works",
          blocks: [
            { kind: "p", text: "Fixing an error usually means writing to the bureau whose report shows it and to the company that reported it. The CFPB says to dispute with both to fully protect your rights. Neither one can charge you." },   // disputes F3, F4, F9, F13
            { kind: "list", items: [
              { term: "The bureau", text: "Dispute with each bureau whose report shows the mistake. It must look into it, pass what you sent along to the company, and send you the results in writing." },   // disputes F15, F79, F81
              { term: "The company that reported it", text: "Write to the address on your report, or the one the company names for disputes. It generally must look into it and answer within 30 days. If the information was wrong, it must fix it at every bureau it reported to." }   // disputes F65, F89, F106, F107
            ] },
            { kind: "source", links: ["cfpb-dispute", "ftc-dispute"] }   // disputes L1, L19
          ]
        },
        {
          id: "what-to-include",
          title: "What to include",
          blocks: [
            { kind: "list", items: [
              "Your full name, address and phone number.",
              "The report number from your credit report, if you have one.",
              "Each mistake, with the account it's on and why it's wrong.",
              "What you want done: the item removed or corrected.",
              "A copy of the page of your report with the mistakes circled.",
              "Copies of papers that back you up. Keep the originals.",
              "Each bureau's own form asks for more, such as your Social Security number and date of birth. This app never asks for those, so add them by hand if you choose to."
            ] },   // disputes F23 to F29, F34, F37, F40, F43, F45; disputes notes, in flux
            { kind: "p", text: "Send it by certified mail with a return receipt, so you can show it arrived, and keep copies of everything you send." },   // disputes F60, F61, F62, F63
            { kind: "source", links: ["cfpb-dispute", "ftc-dispute", "cfpb-sample-letters", "ftc-sample-letter"] }   // disputes L1, L19, L9, L20
          ]
        },
        {
          id: "how-long",
          title: "How long it takes",
          blocks: [
            { kind: "p", text: "A bureau generally has 30 days from getting your dispute. It's 45 days if you dispute after getting your free annual report, and up to 15 more if you send new information during the 30 days. The results come in writing within five business days after it finishes, with a free copy of your report if anything changed. An item that is wrong, incomplete or can't be verified must be corrected or deleted." },   // disputes F71, F72, F74, F81, F97, F98, F101
            { kind: "source", links: ["cfpb-dispute-time", "ftc-dispute", "cfpb-rights"] }   // disputes L3, L19, L18
          ]
        },
        {
          id: "where-to-send",
          title: "Where to send it",
          blocks: [
            { kind: "p", text: "Each bureau takes disputes online, by phone and by mail. Disputing online needs a free account with that bureau. Experian says to call the number printed on your report. Where official pages disagree on a phone number or an address, only the bureau's own page is shown." },   // disputes F48, F49, F53, F54, F56, F57; disputes notes, in flux
            { kind: "contacts", job: "dispute" }
          ]
        },
        {
          id: "if-it-goes-nowhere",
          title: "If it goes nowhere",
          blocks: [
            { kind: "p", text: "A bureau may keep reporting an item it has checked and found accurate. If you have new papers that back you up, you can file a new dispute with them." },   // disputes F110, F128, F129, F130
            { kind: "list", items: [
              "Ask the bureau to add a short statement of your side to your file. Later reports that show the item carry it. This applies to disputes sent to a bureau.",
              "Go back to the company that reported it. Experian calls that the best next step.",
              "Complain to the CFPB online or at (855) 411-2372. As of November 29, 2026, the CFPB asks you to dispute with the bureau first and to wait until 45 days have passed or the dispute is no longer open.",
              "Contact your state attorney general. Your state may protect you beyond federal law.",
              "Talk with a lawyer. The CFPB says you may have the right to sue when a bureau doesn't answer a dispute or answers it poorly."
            ] },   // disputes F115, F117, F118, F119, F131, F132, F134, F135, F144, F146, F147; disputes C16
            { kind: "source", links: ["cfpb-disagree", "cfpb-complaint", "usa-attorney-general"] }   // disputes L2, L14, L29
          ]
        }
      ]
    },

    reports: {
      sections: [
        {
          id: "free-reports",       // fixed: shown at the top of Reports
          title: "The free reports",
          blocks: [
            { kind: "p", text: "A credit report is a record of how you've handled credit. It lists your accounts, balances and payment history, any collections, and who has looked at your file. Equifax, Experian and TransUnion each keep their own, and they can differ because lenders don't have to report to all three." },   // reports F62, F64, F65, F67, F69
            { kind: "p", text: "You can get each bureau's report free every week at AnnualCreditReport.com, the only website authorized to fill orders for the free reports. You can also ask by phone at 1-877-322-8228. The law itself promises one free report from each bureau every 12 months, and the bureaus made weekly reports permanent in October 2023. The reports don't include a score, and checking your own doesn't hurt it." },   // reports F1, F8, F10, F12, F86, F107; reports C1, C2
            { kind: "source", lead: "The one official site", links: ["annual-report"] },
            { kind: "source", links: ["cfpb-free-reports", "ftc-free-reports", "ftc-weekly", "cfpb-check-own"] }   // reports L10, L28, L32, L17
          ]
        },
        {
          id: "what-to-check",      // fixed: shown at the foot of Reports
          title: "What to check on a report",
          blocks: [
            { kind: "list", items: [
              "Your name, address and phone number are right.",
              "Every account is yours. Accounts you didn't open can be a sign of identity theft.",
              "No accounts from someone with a name like yours.",
              "Closed accounts aren't shown as open.",
              "You're not listed as the owner of an account where you're only an authorized user.",
              "No payments marked late that weren't.",
              "The dates are right: last payment, date opened and date of first delinquency.",
              "The same debt isn't listed more than once.",
              "Balances and credit limits match your accounts. A balance can lag a little behind your account, so a small gap isn't always an error.",
              "Old negative items, especially anything more than seven years old.",
              "Any inquiry you don't recognize."
            ] },   // reports F119 to F130, F132
            { kind: "p", text: "If you find a mistake, contact both the bureau and the company that reported it. Fix errors walks through it." },   // reports F133
            { kind: "source", links: ["cfpb-errors", "ftc-free-reports"] }   // reports L16, L28
          ]
        }
      ]
    },

    utilization: {
      sections: [
        {
          id: "which-balance",      // fixed: shown beside the cards on Utilization
          title: "Which balance gets reported",
          blocks: [
            { kind: "p", text: "Card companies usually report your balance as of the day your statement closes. So a card you pay in full every month can still show a balance on your report. FICO looks at each card and at all your cards together." },   // models F128, F130, F131
            { kind: "p", text: "Paying before the statement closes lowers the balance that gets reported. Neither FICO nor VantageScore publishes a cutoff the score uses. The 30 and 10 percent amounts here are common guideposts. The CFPB says many experts suggest staying under 30 percent, and people with the highest scores often use under 10 percent." },   // models F119, F121, F125, F126, F131
            { kind: "source", links: ["fico-amounts-owed", "fico-utilization-blog", "cfpb-good-score"] }   // models L7, L15; questions L8
          ]
        }
      ]
    },

    scores: {
      sections: [
        {
          id: "free-score",         // fixed: shown on Scores before the first score is added
          title: "Where to get a score free",
          blocks: [
            { kind: "p", text: "Your free credit reports don't come with a score, but there are free ways to see one. A free score may be a different model or bureau from the one a lender uses." },   // reports F86, F89, F95
            { kind: "list", items: [
              "Your card company or lender, often on your statement or when you sign in.",
              "A nonprofit credit counselor or a HUD-trained housing counselor, who can often go over it with you.",
              "myFICO's free plan, a FICO Score 8 from Equifax data, updated monthly.",
              "Experian's free account, a FICO Score 8 with your Experian report.",
              "Equifax's free account, a VantageScore 3.0 with your Equifax report.",
              "TransUnion's free account, a VantageScore 3.0 with your TransUnion report.",
              "The bureaus' free accounts need you to sign up, and Experian's and TransUnion's show card offers."
            ] },   // reports F89, F90, F91, F99 to F104; reports notes, in flux
            { kind: "source", links: ["cfpb-free-score", "cfpb-no-score", "myfico-plans", "experian-free", "equifax-free", "transunion-free-score"] }   // reports L12, L51, L45, L42, L49
          ]
        }
      ]
    }
  },

  letter: {
    subject: "Re: Dispute of information on my credit report",
    greeting: "To whom it may concern,",
    opening: "I am writing to dispute information in my credit file. The items below are inaccurate or incomplete.",   // disputes F157, F162, F163
    blanks: ["Report number", "Account number as shown on the report", "Company that reported it", "Copies enclosed"],   // disputes F24, F25, F44, F157, F162
    wrongLabel: "What is wrong:",
    wantLabel: "What I am asking you to do:",
    closing: "Please investigate these items, correct or delete what is wrong, and send me the results in writing.",   // disputes F27, F30, F80, F162
    signoff: "Sincerely,"
  }
};
