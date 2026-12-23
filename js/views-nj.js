/* views-nj.js — New Jersey's rules for the license, the ceremony, the certificate, a name change and sales tax.
   Every statement here was read on the state's own pages on the date in READ. Check them again before changing any wording. */
(function (root) {
  'use strict';
  var App = root.App, UI = root.UI, Calc = root.Calc, Store = root.Store, h = UI.h, btn = UI.btn;

  var READ = '2026-12-23', BRING = 'Applying for the license';
  // [what it covers, link, name, date shown on it]
  var SOURCES = [
    ['License', 'https://www.nj.gov/health/vital/registration-vital/marriage-licenses/', 'Department of Health, marriage licenses', 'reviewed August 2025'],
    ['License', 'https://www.nj.gov/health/vital/documents/factsheet/domestic_status/marriage_application_requirements.pdf', 'Department of Health, fact sheet', 'June 2018'],
    ['Application form', 'https://www.nj.gov/health/forms/reg-77a.pdf', 'Form REG-77A', 'April 2019'],
    ['Who can perform it', 'https://pub.njleg.gov/bills/2024/PL25/222_.HTM', 'P.L.2025, chapter 222', 'approved January 2026'],
    ['Online ministers', 'https://www.nj.gov/health/vital/contact-us/faqs/', 'Department of Health, questions', 'reviewed January 2022'],
    ['Witnesses, and the 5 days', 'https://pub.njleg.gov/bills/2006/PL06/103_.HTM', 'P.L.2006, chapter 103', 'approved December 2006'],
    ['Certified copies', 'https://www.nj.gov/health/vital/order-vital/fees/', 'Department of Health, fees', 'reviewed August 2025'],
    ['Name change', 'https://www.nj.gov/mvc/drivertopics/namechange.htm', 'Motor Vehicle Commission', 'no date shown'],
    ['Matching names', 'https://www.nj.gov/mvc/realid/name-matches.html', 'Motor Vehicle Commission, REAL ID', 'no date shown'],
    ['The two weeks', 'https://pub.njleg.gov/Bills/2026/S4000/3918_I1.HTM', 'Bill S3918, which quotes the current law', 'March 2026'],
    ['Sales tax', 'https://www.nj.gov/treasury/taxation/pdf/pubs/sales/su4.pdf', 'New Jersey Sales Tax Guide', 'July 2022'],
    ['Catering and tips', 'https://www.nj.gov/treasury/taxation/pdf/pubs/sales/su1.pdf', 'Restaurants and New Jersey Taxes', 'March 2023'],
    ['Reception halls', 'https://www.nj.gov/treasury/taxation/pdf/pubs/sales/su13.pdf', 'Hotel Occupancies and New Jersey Taxes', 'March 2023']
  ];

  function facts(title, rows, before) {
    return h('section', { class: 'block' }, h('h2', null, title), before || null,
      h('dl', { class: 'terms' }, rows.map(function (r) { return [h('dt', null, r[0]), h('dd', null, r[1])]; })));
  }

  function bringList() {
    var l = App.S.lists.filter(function (x) { return x.name === BRING; })[0];
    if (l) { root.location.hash = '#/lists/' + l.id; return; }
    App.addList(BRING, Store.STARTERS.filter(function (s) { return s[0] === BRING; })[0][1]);
  }

  function dates() {
    var wd = App.S.settings.weddingDate, today = App.today(), d = wd && Calc.licenseDates(wd);
    var bring = btn('What to bring', bringList, '', 'nj-bring');
    if (!wd) return h('div', { class: 'notice' }, h('h2', null, 'When to apply'), h('p', null, 'Set the wedding date on Home, and this page works out your license dates.'), h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/home' }, 'Go to Home'), bring));
    if (today > wd) return null;
    if (today > d.last) return h('div', { class: 'notice strong' }, h('h2', null, 'If you have no license yet'), h('p', null, 'Call the registrar today. The 72-hour wait may no longer fit before the wedding, and only a Superior Court judge can shorten it, in an emergency.'));
    return h('section', { class: 'block' }, h('h2', null, 'Your license dates'), App.ledger([
      [h('span', null, 'A good time to apply', h('small', null, 'our suggestion, two to four weeks before')), App.date(d.from) + ' to ' + App.date(d.to)],
      [h('span', null, 'Too early to have it issued', h('small', null, 'it would expire before the wedding')), 'before ' + App.date(d.firstIssue)],
      [h('span', null, 'Last weekday to apply', h('small', null, 'leaves no room for a closed office')), App.date(d.last)]]),
      h('div', { class: 'actions' }, btn('Add to my calendar', function () {
        App.appointmentForm(null, { title: 'Apply for the marriage license', date: d.from < today ? today : d.from, notes: 'Go together, with a witness who is 18 or older.' });
      }, 'primary', 'nj-cal'), bring));
  }

  App.views.nj = function () {
    return { title: 'New Jersey rules', body: [
      h('p', { class: 'muted' }, 'For a wedding in New Jersey. If you marry in another state, use that state’s license rules instead.'),
      dates(),
      facts('Getting the license', [
        ['Where to apply', 'With the local registrar in the New Jersey town where either of you lives. That license is good anywhere in the state. If neither of you lives in New Jersey, apply in the town where the ceremony will be, and it is good only there. Call first, because some offices work by appointment.'],
        ['Who goes', 'Both of you, with a witness who is 18 or older. You sign the application there under oath, so do not sign it at home. If one of you applies first to start the wait, the same witness has to come back with the other.'],
        ['The wait', 'The license cannot be issued until 72 hours after you apply, so plan on a second trip to collect it.'],
        ['How long it lasts', 'The license expires 30 days after it is issued. The application is good for six months.'],
        ['The fee', '$28, set by the state. Ask the registrar how you can pay.']]),
      facts('The ceremony', [
        ['Who can perform it', 'A judge, a mayor, a county or municipal clerk, a member of the clergy of any religion, or a civil celebrant certified by the Secretary of State, among others. The state says ministers ordained online can perform weddings, and suggests checking with the ministry. The law lists no one-day license for a friend.'],
        ['Witnesses', 'At least two people who were at the ceremony sign the certificate.'],
        ['Sending it in', 'Whoever performs the ceremony sends the license and certificate to the registrar where you married, within 5 days.']]),
      facts('After the wedding', [
        ['Certified copies', 'Order them from the registrar in the town where you married, or from the state office. The state charges $25 for the first copy and $2 for each extra one in the same order. Towns set their own fees.'],
        ['If you change your name', 'Start with Social Security, so your records match. Then take a certified copy of the marriage certificate and your other ID papers to a Motor Vehicle Commission licensing center. The law asks for this within two weeks of the name change.']]),
      facts('Sales tax on wedding costs', [
        ['Taxed', 'Catering, flowers, photography, video, printing, calligraphy, jewelry, ring sizing, gift wrapping and rented equipment.'],
        ['Not taxed', 'Wedding clothes, beauty salon services, a DJ, transportation, insurance and renting a reception hall.'],
        ['Tips and service charges', 'Not taxed when the bill lists the charge separately, calls it a tip or gratuity, and all of it goes to the staff. Ask where a “service charge” goes.'],
        ['Cake', 'Bakery items are not taxed unless the seller supplies plates, forks or napkins.'],
        ['Photos', 'A photographer’s services are taxed. The guide says digital photos sent electronically are not. Ask how yours will be billed.']],
        h('p', null, 'The state rate is 6.625%. When you enter a quote, check whether tax is already in it.')),
      h('section', { class: 'block' }, h('details', { class: 'more' }, h('summary', null, 'Sources, and what could change'),
        h('p', { class: 'small' }, 'Read on ' + App.date(READ) + '. This is a summary, not legal or tax advice. Your registrar and each vendor can confirm the details.'),
        h('p', { class: 'small' }, 'On that day, bills to change when the 72-hour wait falls, allow video appointments, allow more time to report a new name and lower the sales tax rate were all still in committee. Check again before you apply.'),
        h('ul', { class: 'rows' }, SOURCES.map(function (s) { return h('li', null, App.outLink(s[1], h('span', { class: 'main' }, h('b', null, s[2]), h('span', null, s[0] + ' · ' + s[3])), 'row')); }))))
    ] };
  };
})(window);
