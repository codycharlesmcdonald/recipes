/* Credit: every outside link, every bureau contact and the score models, in one place. The pages draw from this
   file; nothing in here is markup, and every value is put on the page as plain text.

   Every value comes from the checked notes in notes/research-*.md (VERIFIED or CORRECTED items only). The comment
   after each entry names the items it rests on: "reports L1" is item L1 in notes/research-reports.md, and so on
   for freeze, disputes, models and questions.

   The shape, so it can be filled without reading the app:

   allowedHosts   A list of host names, lower case, no "www." and no path ("usa.gov"). A link is drawn as a link
                  only when its address starts with https:// and its host is one of these or ends with "." plus
                  one of these ("www.usa.gov", "consumer.usa.gov"). Anything else is drawn as plain words, so a
                  typing slip can never send anyone to another site.

   links          One entry for each outside page, by an id of your choosing (lower case letters, digits and
                  dashes). The guide points at these ids.
                    "some-id": { label: "The words of the link", url: "https://..." }
                  One id is fixed: "annual-report", the one official site for the free reports. The reminder on
                  Reports links to it and the calendar file carries its address, so keep that id as it is.

   bureaus        One entry each for equifax, experian and transunion (those three ids are fixed). Each has the
                  bureau's name and three jobs: freeze, fraudAlert and dispute. Each job has
                    url    the bureau's own page for that job (https, on an allowed host)
                    phone  the number as people should read it, "(000) 000-0000"
                    mail   the mailing address, one string for each line of the envelope
                  The dispute mailing address is the one the letter on Fix errors is addressed to.
                  Spec rule 7: a phone or an address is printed only when two official pages agree on it.
                  Where they disagree, leave it out: phone: "" and mail: []. The page then draws no row for
                  it and the bureau's own page (url) is the way in. With no dispute address the letter leaves
                  lines to write one on and points at the bureau's dispute page.

   models         The score models the Add a score form offers, in the order shown. The ids are fixed (saved
                  scores carry them); "other" must stay last.
                    id     fixed
                    name   as people know it
                    maker  the company that makes the model, named beside the band ("<maker> calls this <band>")
                    min    the lowest score the model gives, a whole number; the form refuses anything lower
                    max    the highest, a whole number; the form refuses anything higher
                    bands  the maker's own bands, lowest first: { name: "the band's name", min: 000, max: 000 }
                           with whole numbers that leave no gap between one band and the next. A band whose
                           numbers are not whole numbers is not drawn. Leave the list empty for a model with no
                           published bands.
                    source the id of the link (in links) where the range and the bands come from; null for none

   freeScores     The free places to see a score that Get a score free lists on Scores, in the order shown.
                  Credit pulls nothing itself: each row opens the place in its own tab, and I have my number
                  opens the Add a score form with the bureau, the model and the name already filled in.
                    id      fixed
                    name    the place, as the row's title and as "Where it came from" in the form
                    what    one sentence on what it shows
                    link    the id of its link (in links)
                    bureau  whose data the score comes from: "equifax", "experian" or "transunion"
                    model   the id of the model it shows (in models)
*/
window.CreditOfficial = {
  allowedHosts: [
    "annualcreditreport.com",       // named in the spec
    "identitytheft.gov",            // named in the spec
    "optoutprescreen.com",          // named in the spec
    "usa.gov",                      // named in the spec
    "fhfa.gov",                     // named in the spec
    "myfico.com",                   // named in the spec, for facts about its own scores
    "vantagescore.com",             // named in the spec, for facts about its own scores
    "equifax.com",                  // Equifax's own host // freeze L1, L2; disputes L31
    "experian.com",                 // Experian's own host // freeze L10, L11; disputes L37
    "transunion.com",               // TransUnion's own host // freeze L15, L18; disputes L41
    "consumerfinance.gov",          // the CFPB, also covers files.consumerfinance.gov // reports L10; disputes L1
    "ftc.gov"                       // the FTC, covers consumer.ftc.gov // reports L28; disputes L19
  ],

  links: {
    // The free reports, identity theft and opting out
    "annual-report": { label: "AnnualCreditReport.com", url: "https://www.annualcreditreport.com/index.action" },   // reports L1
    "identity-theft": { label: "IdentityTheft.gov", url: "https://www.identitytheft.gov/" },                       // freeze L31
    "identity-theft-steps": { label: "IdentityTheft.gov: what to do right away", url: "https://www.identitytheft.gov/Steps" },   // freeze L32
    "opt-out": { label: "OptOutPrescreen.com", url: "https://www.optoutprescreen.com/" },                          // freeze L38

    // Reports and free scores
    "cfpb-free-reports": { label: "CFPB: how to get your free reports", url: "https://www.consumerfinance.gov/ask-cfpb/how-do-i-get-a-free-copy-of-my-credit-reports-en-5/" },   // reports L10
    "ftc-free-reports": { label: "FTC: free credit reports", url: "https://consumer.ftc.gov/articles/free-credit-reports" },   // reports L28
    "cfpb-what-report": { label: "CFPB: what is a credit report", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-report-en-309/" },   // reports L13
    "cfpb-errors": { label: "CFPB: common errors to look for", url: "https://www.consumerfinance.gov/ask-cfpb/what-are-common-credit-report-errors-that-i-should-look-for-on-my-credit-report-en-313/" },   // reports L16
    "cfpb-free-score": { label: "CFPB: where to get your scores", url: "https://www.consumerfinance.gov/ask-cfpb/where-can-i-get-my-credit-scores-en-316/" },   // reports L12
    "myfico-plans": { label: "myFICO: plans, including the free one", url: "https://www.myfico.com/products/fico-score-plans" },   // reports L51
    "experian-free": { label: "Experian: free report and FICO Score", url: "https://www.experian.com/credit/credit-report/" },   // reports L45
    "equifax-free": { label: "Equifax: free score and report", url: "https://www.equifax.com/personal/products/credit/free-credit-score/" },   // reports L42
    "cfpb-no-score": { label: "CFPB: free reports don't include scores", url: "https://www.consumerfinance.gov/ask-cfpb/i-got-my-free-credit-reports-but-they-do-not-include-my-credit-scores-can-i-get-my-credit-score-for-free-too-en-6/" },   // reports L19
    "ftc-weekly": { label: "FTC: weekly free reports made permanent", url: "https://consumer.ftc.gov/consumer-alerts/2023/10/you-now-have-permanent-access-free-weekly-credit-reports" },   // reports L32
    "transunion-free-score": { label: "TransUnion: free credit score", url: "https://www.transunion.com/free-credit-score" },   // reports L49

    // How scores work
    "fico-whats-in": { label: "myFICO: what's in your credit score", url: "https://www.myfico.com/credit-education/whats-in-your-credit-score" },   // models L1
    "fico-what-is": { label: "myFICO: what is a FICO Score", url: "https://www.myfico.com/credit-education/what-is-a-fico-score" },   // models L2
    "fico-credit-scores": { label: "myFICO: what is a credit score", url: "https://www.myfico.com/credit-education/credit-scores" },   // models L3
    "fico-versions": { label: "myFICO: FICO Score versions", url: "https://www.myfico.com/credit-education/credit-scores/fico-score-versions" },   // models L4
    "fico-amounts-owed": { label: "myFICO: amounts owed", url: "https://www.myfico.com/credit-education/credit-scores/amount-of-debt" },   // models L7
    "fico-utilization-blog": { label: "myFICO: what should my utilization be", url: "https://www.myfico.com/credit-education/blog/credit-utilization-be" },   // models L15
    "vantage-guide": { label: "VantageScore: the complete guide to your VantageScore", url: "https://vantagescore.com/consumers/blog/the-complete-guide-to-your-vantagescore" },   // models L23
    "vantage-how": { label: "VantageScore: how credit scores work", url: "https://www.vantagescore.com/consumers/how-credit-scores-work" },   // models L21
    "cfpb-what-score": { label: "CFPB: what is a credit score", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-score-en-315/" },   // models L33; questions L28
    "fhfa-scores": { label: "FHFA: credit scores", url: "https://www.fhfa.gov/policy/credit-scores" },   // models L43
    "equifax-score-updates": { label: "Equifax: when do credit scores update", url: "https://www.equifax.com/personal/education/credit/score/articles/-/learn/how-often-does-your-credit-score-update/" },   // models L52

    // The questions
    "cfpb-how-long": { label: "CFPB: how long information stays on a report", url: "https://www.consumerfinance.gov/ask-cfpb/how-long-does-information-stay-on-my-credit-report-en-323/" },   // questions L1
    "cfpb-bankruptcy": { label: "CFPB: bankruptcy on credit reports", url: "https://www.consumerfinance.gov/ask-cfpb/how-long-does-a-bankruptcy-appear-on-credit-reports-en-325/" },   // questions L2
    "equifax-how-long": { label: "Equifax: how long information stays", url: "https://www.equifax.com/personal/help/article-list/-/h/a/information-stays-equifax-credit-report/" },   // questions L65
    "experian-how-long": { label: "Experian: how long information stays", url: "https://www.experian.com/blogs/ask-experian/how-long-does-it-take-information-to-come-off-your-report/" },   // questions L71
    "transunion-how-long": { label: "TransUnion: how long closed accounts stay", url: "https://www.transunion.com/blog/credit-advice/how-long-do-closed-accounts-stay-on-credit-report" },   // questions L80
    "transunion-bankruptcy": { label: "TransUnion: how long a bankruptcy stays", url: "https://www.transunion.com/blog/credit-advice/how-long-does-bankruptcy-stay-on-credit-report" },   // questions L79
    "cfpb-medical": { label: "CFPB: medical bills and your credit", url: "https://www.consumerfinance.gov/ask-cfpb/do-medical-bills-affect-my-credit-and-where-do-i-find-out-whats-in-my-medical-payment-history-en-1837/" },   // questions L14
    "cfpb-medical-rule": { label: "CFPB: the medical debt rule, vacated", url: "https://www.consumerfinance.gov/rules-policy/final-rules/prohibition-on-creditors-and-consumer-reporting-agencies-concerning-medical-information-regulation-v/" },   // questions L15
    "fico-collections": { label: "myFICO: how collections affect credit", url: "https://www.myfico.com/credit-education/faq/negative-reasons/collections-affect-credit" },   // questions L84
    "fico-negative-age": { label: "myFICO: how long negative information stays", url: "https://www.myfico.com/credit-education/faq/negative-reasons/how-long-negative-information-remain-on-credit-report" },   // questions L85
    "cfpb-check-own": { label: "CFPB: does checking my report hurt my score", url: "https://www.consumerfinance.gov/ask-cfpb/does-requesting-my-credit-report-hurt-my-credit-score-en-1229/" },   // questions L25
    "cfpb-inquiry": { label: "CFPB: what is a credit inquiry", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-inquiry-en-1317/" },   // questions L23
    "fico-inquiries": { label: "myFICO: do credit inquiries lower your score", url: "https://www.myfico.com/credit-education/credit-reports/does-checking-credit-score-lower-it" },   // questions L82
    "cfpb-rate-shopping": { label: "CFPB: rate shopping and inquiries", url: "https://www.consumerfinance.gov/ask-cfpb/what-kind-of-credit-inquiry-has-no-effect-on-my-credit-score-en-321/" },   // questions L24
    "cfpb-closing": { label: "CFPB: closing a credit card", url: "https://www.consumerfinance.gov/ask-cfpb/does-it-hurt-my-credit-to-close-a-credit-card-en-1231/" },   // questions L3
    "fico-closing": { label: "myFICO: closing a credit card", url: "https://www.myfico.com/credit-education/faq/cards/impact-of-closing-credit-card-account" },   // questions L89
    "cfpb-good-score": { label: "CFPB: how to get and keep a good score", url: "https://www.consumerfinance.gov/ask-cfpb/how-do-i-get-and-keep-a-good-credit-score-en-318/" },   // questions L8
    "cfpb-authorized-user": { label: "CFPB: authorized users and the debt", url: "https://www.consumerfinance.gov/ask-cfpb/i-was-an-authorized-user-on-my-deceased-relatives-credit-card-account-am-i-liable-to-repay-the-debt-en-1485/" },   // questions L30
    "fico-authorized-user": { label: "myFICO: authorized users", url: "https://www.myfico.com/credit-education/faq/scores/authorized-user" },   // questions L87
    "cfpb-bnpl": { label: "CFPB: buy now, pay later", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-a-buy-now-pay-later-bnpl-loan-en-2119/" },   // questions L22
    "transunion-bnpl": { label: "TransUnion: buy now, pay later", url: "https://www.transunion.com/buy-now-pay-later" },   // questions L78
    "fico-bnpl": { label: "myFICO: buy now, pay later and your score", url: "https://www.myfico.com/credit-education/faq/scores/how-does-bnpl-impact-score" },   // questions L91
    "experian-bnpl": { label: "Experian: buy now, pay later", url: "https://www.experian.com/blogs/ask-experian/what-is-buy-now-pay-later-and-does-it-impact-my-credit/" },   // questions L77
    "cfpb-rent": { label: "CFPB: late rent and your credit", url: "https://www.consumerfinance.gov/ask-cfpb/does-late-rent-affect-my-credit-score-en-1815/" },   // questions L9
    "vantage-mortgage-faq": { label: "VantageScore: mortgage FAQs", url: "https://vantagescore.com/what-we-do/mortgage-faqs" },   // questions L94
    "cfpb-utilities": { label: "CFPB: utility and phone bills", url: "https://www.consumerfinance.gov/ask-cfpb/does-my-history-of-paying-utility-bills-like-telephone-cable-electricity-or-water-go-in-my-credit-report-en-1817/" },   // questions L10
    "cfpb-remove-accurate": { label: "CFPB: removing accurate negative information", url: "https://www.consumerfinance.gov/ask-cfpb/is-it-possible-to-remove-accurate-negative-information-from-my-credit-report-en-1249/" },   // questions L4; disputes L4
    "experian-goodwill": { label: "Experian: goodwill letters", url: "https://www.experian.com/blogs/ask-experian/what-is-goodwill-letter/" },   // questions L76
    "ftc-fixing-credit": { label: "FTC: fixing your credit", url: "https://consumer.ftc.gov/articles/fixing-your-credit-faqs" },   // questions L39; disputes L22
    "cfpb-repair-scam": { label: "CFPB: credit repair scams", url: "https://www.consumerfinance.gov/ask-cfpb/how-can-i-tell-a-credit-repair-scam-from-a-reputable-credit-counselor-en-1343/" },   // questions L17; disputes L5
    "cfpb-build": { label: "CFPB: ways to start or rebuild credit", url: "https://www.consumerfinance.gov/ask-cfpb/what-are-some-ways-to-start-or-rebuild-a-good-credit-history-en-2155/" },   // questions L16
    "fico-requirements": { label: "myFICO: what you need for a FICO Score", url: "https://www.myfico.com/credit-education/faq/scores/fico-score-requirements" },   // questions L83
    "cfpb-employers": { label: "CFPB: what employers see", url: "https://www.consumerfinance.gov/ask-cfpb/when-i-apply-for-a-job-what-do-employers-see-when-they-do-a-credit-check-for-employment-and-a-background-check-en-1823/" },   // questions L12
    "ftc-employer": { label: "FTC: employer background checks", url: "https://consumer.ftc.gov/articles/employer-background-checks-and-your-rights" },   // questions L43
    "cfpb-spouse": { label: "CFPB: a spouse's score", url: "https://www.consumerfinance.gov/ask-cfpb/if-my-spouse-has-a-bad-credit-score-does-it-affect-my-credit-score-en-1291/" },   // questions L5
    "equifax-marriage": { label: "Equifax: marriage and credit", url: "https://www.equifax.com/personal/education/life-stages/articles/-/learn/myths-vs-facts-marriage-and-credit/" },   // questions L67
    "fico-not-in-score": { label: "myFICO: what's not in your score", url: "https://www.myfico.com/credit-education/credit-scores/whats-not-in-your-credit-score" },   // questions L81
    "ftc-credit-scores": { label: "FTC: credit scores", url: "https://consumer.ftc.gov/articles/credit-scores" },   // questions L44
    "experian-not-included": { label: "Experian: what isn't in your report", url: "https://www.experian.com/blogs/ask-experian/what-is-not-included-in-your-credit-report/" },   // questions L73
    "cfpb-old-debts": { label: "CFPB: old debts and the time limit to sue", url: "https://www.consumerfinance.gov/ask-cfpb/can-debt-collectors-collect-a-debt-thats-several-years-old-en-1423/" },   // questions L20
    "ftc-debt-collection": { label: "FTC: debt collection", url: "https://consumer.ftc.gov/articles/debt-collection-faqs" },   // questions L41
    "cfpb-collector-report": { label: "CFPB: when a collector can report", url: "https://www.consumerfinance.gov/ask-cfpb/when-can-a-debt-collector-report-to-a-credit-reporting-agency-en-2111/" },   // questions L21
    "ftc-cosigning": { label: "FTC: cosigning a loan", url: "https://consumer.ftc.gov/articles/cosigning-loan-faqs" },   // questions L40
    "ftc-understanding": { label: "FTC: understanding your credit", url: "https://consumer.ftc.gov/articles/understanding-your-credit" },   // questions L45
    "cfpb-counseling": { label: "CFPB: credit counseling", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-credit-counseling-en-1451/" },   // questions L18
    "cfpb-debt-relief": { label: "CFPB: debt relief and settlement", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-relief-program-and-how-do-i-know-if-i-should-use-one-en-1457/" },   // questions L19
    "ftc-get-out-debt": { label: "FTC: how to get out of debt", url: "https://consumer.ftc.gov/articles/how-get-out-debt" },   // questions L42

    // Protect
    "cfpb-freeze": { label: "CFPB: what is a credit freeze", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-freeze-or-security-freeze-on-my-credit-report-en-1341/" },   // freeze L40
    "ftc-freezes-alerts": { label: "FTC: credit freezes and fraud alerts", url: "https://consumer.ftc.gov/articles/credit-freezes-and-fraud-alerts" },   // freeze L23
    "cfpb-identity-theft": { label: "CFPB: if you're a victim of identity theft", url: "https://www.consumerfinance.gov/ask-cfpb/what-do-i-do-if-i-am-a-victim-of-identity-theft-en-31/" },   // freeze L41
    "ftc-prescreened": { label: "FTC: prescreened offers", url: "https://consumer.ftc.gov/articles/what-know-about-prescreened-offers-credit-and-insurance" },   // freeze L25

    // Fix errors
    "cfpb-dispute": { label: "CFPB: how to dispute an error", url: "https://www.consumerfinance.gov/ask-cfpb/how-do-i-dispute-an-error-on-my-credit-report-en-314/" },   // disputes L1
    "cfpb-dispute-time": { label: "CFPB: how long a dispute takes", url: "https://www.consumerfinance.gov/ask-cfpb/how-long-does-it-take-to-repair-an-error-on-a-credit-report-en-1339/" },   // disputes L3
    "cfpb-disagree": { label: "CFPB: if you disagree with the results", url: "https://www.consumerfinance.gov/ask-cfpb/what-if-i-disagree-with-the-results-of-my-credit-report-dispute-en-1327/" },   // disputes L2
    "ftc-dispute": { label: "FTC: disputing errors on your credit reports", url: "https://consumer.ftc.gov/articles/disputing-errors-your-credit-reports" },   // disputes L19
    "ftc-sample-letter": { label: "FTC: sample letter to a credit bureau", url: "https://consumer.ftc.gov/articles/sample-letter-credit-bureaus-disputing-errors-credit-reports" },   // disputes L20
    "cfpb-sample-letters": { label: "CFPB: sample dispute letters", url: "https://www.consumerfinance.gov/consumer-tools/credit-reports-and-scores/sample-letters-dispute-credit-report-information/" },   // disputes L9
    "cfpb-complaint": { label: "CFPB: submit a complaint", url: "https://www.consumerfinance.gov/complaint/" },   // disputes L14
    "cfpb-rights": { label: "CFPB: summary of your rights", url: "https://files.consumerfinance.gov/f/documents/bcfp_consumer-rights-summary_2018-09.pdf" },   // disputes L18
    "usa-attorney-general": { label: "USAGov: your state attorney general", url: "https://www.usa.gov/state-attorney-general" },   // disputes L29
    "experian-dispute": { label: "Experian: disputes", url: "https://www.experian.com/help/dispute-credit/" }   // disputes L37
  },

  bureaus: {
    equifax: {
      name: "Equifax",
      freeze: {
        url: "https://www.equifax.com/personal/credit-report-services/credit-freeze/",   // freeze L1
        phone: "",                  // left out: Equifax prints (888) 298-0045, the FTC 800-685-1111, the CFPB list (888) 378-4329 // freeze C1, C20, A4
        mail: ["Equifax Information Services LLC", "P.O. Box 105788", "Atlanta, GA 30348-5788"]   // two Equifax forms agree, no page disagrees // freeze C2, C3
      },
      fraudAlert: {
        url: "https://www.equifax.com/personal/credit-report-services/credit-fraud-alerts/",   // freeze L2
        phone: "",                  // left out: Equifax pages print 888-836-6351, (800) 525-6285 and (800) 685-1111 // freeze C5, C26, A4
        mail: ["Equifax Information Services LLC", "P.O. Box 105069", "Atlanta, GA 30348-5069"]   // Equifax form, CFPB and IdentityTheft.gov agree // freeze C6, C26
      },
      dispute: {
        url: "https://www.equifax.com/personal/credit-report-services/credit-dispute/",   // disputes L31
        phone: "",                  // left out: Equifax prints 1-888-378-4329, the CFPB and FTC (866) 349-5191 // disputes C4, C5
        mail: []                    // left out: Equifax and the CFPB print ZIP 30374, the FTC 30348 // disputes C1 to C3, A1
      }
    },
    experian: {
      name: "Experian",
      freeze: {
        url: "https://www.experian.com/help/credit-freeze/",   // freeze L10
        phone: "(888) 397-3742",    // Experian, IdentityTheft.gov and the CFPB agree // freeze C8, C21
        mail: ["Experian", "P.O. Box 9554", "Allen, TX 75013"]   // Experian, IdentityTheft.gov and the CFPB agree // freeze C9
      },
      fraudAlert: {
        url: "https://www.experian.com/help/fraud-alert/",   // freeze L11
        phone: "(888) 397-3742",    // Experian and the CFPB agree // freeze C10, C27
        mail: ["Experian", "P.O. Box 9554", "Allen, TX 75013"]   // Experian and the CFPB agree // freeze C11, C27
      },
      dispute: {
        url: "https://www.experian.com/help/dispute-credit/",   // disputes L37
        phone: "(888) 397-3742",    // the CFPB and FTC agree; Experian itself says to call the number on your report // disputes C9, C10
        mail: ["Experian", "P.O. Box 4500", "Allen, TX 75013"]   // Experian, the FTC and the CFPB agree // disputes C7, C8
      }
    },
    transunion: {
      name: "TransUnion",
      freeze: {
        url: "https://www.transunion.com/credit-freeze",   // freeze L15
        phone: "",                  // left out: TransUnion pages give 888-909-8872 and 800-916-8800, the CFPB list (800) 916-8872 // freeze C13, C14; questions notes
        mail: ["TransUnion", "P.O. Box 160", "Woodlyn, PA 19094"]   // three TransUnion pages agree // freeze C15
      },
      fraudAlert: {
        url: "https://www.transunion.com/fraud-alerts",   // freeze L18
        phone: "",                  // left out: TransUnion says 800-916-8800, the CFPB and IdentityTheft.gov 888-909-8872 // freeze C17, C28
        mail: ["TransUnion", "P.O. Box 2000", "Chester, PA 19016"]   // TransUnion, the CFPB and IdentityTheft.gov agree // freeze C18, C28
      },
      dispute: {
        url: "https://www.transunion.com/credit-disputes/dispute-your-credit",   // disputes L41
        phone: "(800) 916-8800",    // TransUnion, the CFPB and the FTC agree on the number (hours differ, so none given) // disputes C13 to C15
        mail: ["TransUnion Consumer Solutions", "P.O. Box 2000", "Chester, PA 19016-2000"]   // box agreed by TransUnion, the FTC and the CFPB guide // disputes C11, C12
      }
    }
  },

  models: [
    {
      id: "fico8",
      name: "FICO Score 8",
      maker: "FICO",                // models F1
      min: 300, max: 850,           // base FICO Scores run 300 to 850 // models F14
      bands: [
        { name: "Poor", min: 300, max: 579 },
        { name: "Fair", min: 580, max: 669 },
        { name: "Good", min: 670, max: 739 },
        { name: "Very good", min: 740, max: 799 },
        { name: "Exceptional", min: 800, max: 850 }
      ],                            // models F56 to F61
      source: "fico-what-is"        // models L2
    },
    {
      id: "fico9",
      name: "FICO Score 9",
      maker: "FICO",                // models F1
      min: 300, max: 850,           // models F14
      bands: [
        { name: "Poor", min: 300, max: 579 },
        { name: "Fair", min: 580, max: 669 },
        { name: "Good", min: 670, max: 739 },
        { name: "Very good", min: 740, max: 799 },
        { name: "Exceptional", min: 800, max: 850 }
      ],                            // the same bands for every base score // models F56 to F61
      source: "fico-what-is"        // models L2
    },
    {
      id: "fico10",
      name: "FICO Score 10",
      maker: "FICO",                // models F1
      min: 300, max: 850,           // models F14
      bands: [
        { name: "Poor", min: 300, max: 579 },
        { name: "Fair", min: 580, max: 669 },
        { name: "Good", min: 670, max: 739 },
        { name: "Very good", min: 740, max: 799 },
        { name: "Exceptional", min: 800, max: 850 }
      ],                            // models F56 to F61
      source: "fico-what-is"        // models L2
    },
    {
      id: "vantage3",
      name: "VantageScore 3.0",
      maker: "VantageScore",        // models F2, F3
      min: 300, max: 850,           // models F18, F19
      bands: [
        { name: "Subprime", min: 300, max: 600 },
        { name: "Near prime", min: 601, max: 660 },
        { name: "Prime", min: 661, max: 780 },
        { name: "Superprime", min: 781, max: 850 }
      ],                            // models F62, A4
      source: "vantage-guide"       // models L23
    },
    {
      id: "vantage4",
      name: "VantageScore 4.0",
      maker: "VantageScore",        // models F2, F3
      min: 300, max: 850,           // models F18, F20
      bands: [
        { name: "Subprime", min: 300, max: 600 },
        { name: "Near prime", min: 601, max: 660 },
        { name: "Prime", min: 661, max: 780 },
        { name: "Superprime", min: 781, max: 850 }
      ],                            // the same tiers for 3.0 and 4.0 // models F62, A4
      source: "vantage-guide"       // models L23
    },
    {
      id: "other",
      name: "Other",
      maker: null,
      min: 250, max: 990,           // the widest in the notes: FICO industry scores from 250, older VantageScores to 990 // models F15, F21
      bands: [],
      source: null
    }
  ],

  freeScores: [
    { id: "experian", name: "Experian's free account", what: "A FICO Score 8 with your Experian report.", link: "experian-free", bureau: "experian", model: "fico8" },   // reports F100, L45
    { id: "equifax", name: "Equifax's free account", what: "A VantageScore 3.0 with your Equifax report.", link: "equifax-free", bureau: "equifax", model: "vantage3" },   // reports F101, F102, L42
    { id: "transunion", name: "TransUnion's free account", what: "A VantageScore 3.0 with your TransUnion report.", link: "transunion-free-score", bureau: "transunion", model: "vantage3" },   // reports F103, L49
    { id: "myfico", name: "myFICO's free plan", what: "A FICO Score 8 from Equifax data, updated monthly.", link: "myfico-plans", bureau: "equifax", model: "fico8" }   // reports F99, L51
  ]
};
