/**
 * Comprehensive disposable / temporary email domain blocklist (520+ domains).
 * Blocks throwaway inboxes on both client pre-validation and backend enforcement.
 */

const RAW_DISPOSABLE_DOMAINS = `
0-mail.com 027168.com 0815.ru 0815.su 0clickemail.com 0wnd.net 0wnd.org
10mail.org 10minut.com.pl 10minutemail.be 10minutemail.cf 10minutemail.co.uk
10minutemail.co.za 10minutemail.com 10minutemail.de 10minutemail.ga 10minutemail.gq
10minutemail.ml 10minutemail.net 10minutemail.nl 10minutemail.pro 10minutemail.us
10minutenemail.de 10minutesmail.com 10minutesmail.fr 10x9.com 123-m.com
12houremail.com 12minutemail.com 12minutemail.net 1ce.us 1chuan.com 1fsdfdsfsdf.tk
1mail.ml 1pad.de 1usemail.com 1zhuan.com 20email.eu 20email.it 20mail.eu 20mail.in
20mail.it 20minutemail.com 20minutemail.it 21cn.com 24hourmail.com 24hourmail.net
2fdgdfgdfgdf.tk 2prong.com 30minutemail.com 33mail.com 3d-painting.com 3mail.ga
4warding.com 4warding.net 4warding.org 5gramos.com 5mail.cf 5mail.ga 60minutemail.com
675hosting.com 675hosting.net 675hosting.org 6ip.us 6mail.cf 6mail.ga 6mail.ml
6paq.com 6url.com 75hosting.com 75hosting.net 75hosting.org 7days-printing.com
7mail.ga 7mail.ml 7tags.com 8mail.cf 8mail.ga 8mail.ml 99experts.com 9mail.cf
9ox.net a-bc.net a45.in abcmail.email abusemail.de abyssmail.com ac20mail.in
acentri.com add3000.pp.ua advarm.com afrobacon.com agedmail.com agtx.net
ajaxapp.net alibaba.org aligmail.com alivance.com amail.club amail.com amail4.me
amilegit.com amiri.net amiriindustries.com anappthat.com ano-mail.net anon-mail.de
anonbox.net anonmails.de anonymbox.com anonymmail.net anonymous-email.net
anonymousmail.org anonymousspeech.com anticensorship.org antichef.com antichef.net
antireg.com antireg.ru antispam.de antispam24.de antispammail.de armyspy.com
artman-conception.com asdasd.nl asdasd.ru autosfromus.com aviary.tk b2cmail.de
baxomale.ht.cx bcdmail.com beefmilk.com big1.us bigprofessor.so bigstring.com
binkmail.com bio-muesli.info bio-muesli.net bladesmail.net bloxter.cu.cc
bobmail.info bodhi.lawlita.com bofthew.com bootymail.com boun.cr bouncr.com
boxformail.in boximail.com boxtemp.com.br breakthru.com brefmail.com brennendesreich.de
broadbandninja.com bsnow.net bspamfree.org bu.mintemail.com buffemail.com
bugmenever.com bugmenot.com bumper.com bund.us bundes-li.ga burnthespam.info
burstmail.info buymoreplays.com buyusedlibrarybooks.org byom.de c2.hu
cachedot.net card.zp.ua casualdx.com cbair.com cek.pm cellurl.com centermail.com
centermail.net chammy.info cheatmail.de chogmail.com choicemail1.com chong-mail.com
chong-mail.net chong-mail.org clixser.com cmail.club cmail.com cmail.net cmail.org
coldemail.info cool.fr.nf correo.blogos.net cosmorph.com courriel.fr.nf
courrieltemporaire.com cpart.me cr.cloudns.asia crapaud.com crazymailing.com
cubiclink.com curryworld.de cust.in cvasp.com d3p.dk dacoolest.com dandikmail.com
dayrep.com dbunker.com dcemail.com deadaddress.com deadchildren.org deadfake.cf
deadfake.ga deadfake.ml deadfake.tk deadspam.com dealja.com delikkt.de desbam.com
despammed.com devnullmail.com dfgh.net digitalsanctuary.com dingbone.com
discard.cf discard.email discard.ga discard.gq discard.ml discard.tk discardmail.com
discardmail.de disposable-email.ml disposable.cf disposable.ga disposable.ml
disposableaddress.com disposableemailaddresses.com disposableinbox.com dispose.it
disposeamail.com disposemail.com dispostable.com dm.w3internet.co.uk dodgeit.com
dodgemail.de dodgit.com dodgit.org donemail.ru dontreg.com dontsendmespam.de
drdrb.com drdrb.net dropcake.de dropmail.me dtm.ms dump-email.info dumpandjunk.com
dumpmail.de dumpyemail.com duskmail.com e-mail.com e-mail.org e4ward.com
easytrashmail.com ee1.pl ee2.pl eelmail.com einrot.com einrot.de ekit.com
email-fake.cf email-fake.com email-fake.ga email-fake.gq email-fake.ml email-fake.tk
email60.com emailage.cf emailage.ga emailage.gq emailage.ml emailage.tk
emaildienst.de emailgo.de emailias.com emailigo.de emailinfive.com emaillime.com
emailmiser.com emailondeck.com emailproxsy.com emails.ga emailsensei.com
emailspam.cf emailspam.ga emailspam.gq emailspam.ml emailspam.tk emailtemporanea.com
emailtemporanea.net emailtemporar.ro emailtemporario.com.br emailthe.net
emailtmp.com emailto.de emailwarden.com emailx.at.hm emailxfer.com emeil.in
emeil.ir emkei.cf emkei.ga emkei.gq emkei.ml emkei.tk emz.net enterto.com
ephemail.net etranquil.com etranquil.net etranquil.org evopo.com explodemail.com
express.net.ua eyee.cc fake-box.com fake-email.pp.ua fake-mail.cf fake-mail.ga
fake-mail.ml fakeinbox.cf fakeinbox.com fakeinbox.ga fakeinbox.ml fakeinbox.tk
fakeinformation.com fakemail.fr fakemailgenerator.com fakemailz.com famail.com
fansworldwide.de fantastmail.com fastacura.com fastchevy.com fastchrysler.com
fastkawasaki.com fastmazda.com fastmitsubishi.com fastnissan.com fastsubaru.com
fastsuzuki.com fasttoyota.com fastyamaha.com ffmails.com fighmail.com filzmail.com
fivemail.de fixmail.tk fizmail.com fleckens.hu flurred.com flyspam.com footard.com
forgetmail.com fornow.eu fr33mail.info frapmail.com freemail.ms freemails.cf
freemails.ga freemails.ml freundlich.tk front14.org fuckingduh.com fudgerub.com
fux0ringduh.com fyii.de garliclife.com gawab.com gelitik.in get-mail.cf
get-mail.ga get-mail.ml get-mail.tk get1mail.com get2mail.fr getairmail.cf
getairmail.com getairmail.ga getairmail.gq getairmail.ml getairmail.tk
getmails.eu getnada.com getonemail.com getonemail.net ghosttexter.de giantmail.de
girlsundertheinfluence.com gishpuppy.com gmial.com goemailgo.com gorillaswithdirtyarmpits.com
gotmail.com gotmail.net gotmail.org gotti.otherinbox.com gpap.info grandmamail.com
grandmasmail.com great-host.in greensloth.com grr.la gsrv.co.uk guerillamail.biz
guerillamail.com guerillamail.de guerillamail.info guerillamail.net guerillamail.org
guerillamailblock.com guerrillamail.biz guerrillamail.com guerrillamail.de
guerrillamail.info guerrillamail.net guerrillamail.org guerrillamailblock.com
gustr.com h.mintemail.com h8s.org haltospam.com harakirimail.com hat-geld.de
hatespam.org hidemail.de hidzz.com hmmail.com hochsitze.com hopemail.biz
hot-mail.cf hot-mail.ga hot-mail.gq hot-mail.ml hot-mail.tk hotpop.com
hulapla.de ieatspam.eu ieatspam.info ihateyoualot.info iheartspam.org
ikbenspamvrij.nl imails.info imgof.com imgv.de imstations.com inbax.tk
inbound.plus inbox.si inboxalias.com inboxbear.com inboxclean.com inboxclean.org
inboxdesign.me inboxkitten.com inboxproxy.com inboxstore.me incognitomail.com
incognitomail.net incognitomail.org infocom.zp.ua insorg-mail.info instant-mail.de
instantemailaddress.com iozak.com ip6.li ipoo.org irish2me.com iwi.net
jetable.com jetable.fr.nf jetable.net jetable.org jnxjn.com jourrapide.com
jsrsolutions.com junk1e.com junkmail.ga junkmail.gq kasmail.com kaspop.com
keepmymail.com killmail.com killmail.net kimsdisk.com kingsq.ga kiois.com
kir.ch.tc klassmaster.com klassmaster.net klzlk.com kook.ml koszmail.pl
kurzepost.de l33r.eu lacks.us lackmail.net ladymail.cz landmail.co lastmail.co
lazyinbox.com lettucekill.com lhsdv.com lifebyfood.com link2mail.net litedrop.com
loadby.us login-email.cf login-email.ga login-email.ml login-email.tk lol.ovpn.to
lolfreak.net lookugly.com lopl.co.cc lortemail.dk lovemeleaveme.com lr78.com
lroid.com lukop.dk m21.cc m4ilweb.info maboard.com mail-filter.com mail-temporaire.fr
mail.by mail.mezimages.net mail.zp.ua mail114.net mail1a.de mail21.cc mail2rss.org
mail333.com mail4trash.com mailbidon.com mailbiz.biz mailblocks.com mailbucket.org
mailcat.biz mailcatch.com mailde.de mailde.info maildrop.cc maildrop.cf maildrop.ga
maildrop.gq maildrop.ml maildx.com maileater.com maileimer.de mailexpire.com
mailfa.tk mailforspam.com mailfree.ga mailfree.gq mailfree.ml mailfreeonline.com
mailguard.me mailhazard.com mailhazard.us mailhz.me mailimate.com mailin8r.com
mailinater.com mailinator.com mailinator.gq mailinator.net mailinator.org
mailinator.us mailinator2.com mailincubator.com mailismagic.com mailjunk.cf
mailjunk.ga mailjunk.gq mailjunk.ml mailjunk.tk mailmate.com mailme.gq mailme.ir
mailme.lv mailme24.com mailmetrash.com mailmoat.com mailms.com mailnator.com
mailnesia.com mailnull.com mailorg.org mailpick.biz mailproxsy.com mailquack.com
mailrock.biz mailsac.com mailscrap.com mailseal.de mailshell.com mailsiphon.com
mailslapping.com mailslite.com mailtemp.info mailtome.de mailtothis.com
mailtrash.net mailtv.net mailtv.tv mailzilla.com mailzilla.org makemenot.com
malahov.de mbx.cc mega.zik.dj meinspamschutz.de meltmail.com messagebeamer.de
mezimages.net mfsa.ru mierdamail.com migmail.pl migumail.com mintemail.com
misterpinball.de mjukglass.nu moakt.co moakt.com moakt.ws mobileninja.co.uk
moburl.com mohmal.com mohmal.im mohmal.in mohmal.tech moncourrier.fr.nf
monemail.fr.nf monmail.fr.nf monumentmail.com ms9.mailslite.com msa.minsmail.com
msb.minsmail.com msg.mailslite.com mt2009.com mt2014.com mt2015.com mucho.co
mx0.wwwnew.eu my10minutemail.com mycard.net.ua mycleaninbox.net myemailboxy.com
mymail-in.net mymailoasis.com mynetstore.de mypack.net mypartyclip.de
myphantomemail.com mysamp.de myspaceinc.com myspaceinc.net myspaceinc.org
myspacepimpedup.com myspamless.com mytemp.email mytempemail.com mytempmail.com
mytrashmail.com nabuma.com nada.email nada.ltd nakedtruth.biz nanonym.ch
neomailbox.com nepwk.com nervmich.net nervtmich.net netmails.com netmails.net
netzidiot.de neverbox.com nice-4u.com nmail.cf no-spam.ws nobulk.com noclickemail.com
nogmailspam.info nomail.pw nomail.xl.cx nomail2me.com nomorespamemails.com
nospam.ze.tc nospam4.us nospamfor.us nospammail.net nospamthanks.info notmailinator.com
notsharingmy.info now.im nowmymail.com nurfuerspam.de nus.edu.sg.tk nwldx.com
objectmail.com obobbo.com odnorazovoe.ru one-time.email oneoffemail.com oneoffmail.com
onewaymail.com onlatedotcom.info online.ms oopi.org opayq.com ordinaryamerican.net
otherinbox.com ourklips.com outlawspam.com ovpn.to owlpic.com pancakemail.com
paplease.com pcusers.otherinbox.com pepbot.com pfui.ru pimpedupmyspace.com
pjjkp.com plexolan.de poczta.onet.pl.tk pokemail.net politikerclub.de poofy.org
pookmail.com privacy.net privatdemail.net privymail.de proxymail.eu prtnx.com
prtz.eu punkass.com putthisinyourspamdatabase.com pwrby.com q314.net qisdo.com
qisoa.com quickinbox.com quickmail.nl rcpt.at reallymymail.com realtyalerts.ca
receiveee.com recode.me reconmail.com recyclemail.dk redchan.it regbypass.com
regbypass.comsafe-mail.net rejectmail.com reliable-mail.com remail.cf remail.ga
rhyta.com rklips.com rmqkr.net royal.net rppkn.com rtrtr.com s0ny.net safe-mail.net
safersignup.de safetymail.info safetypost.de sandelf.de saynotospams.com
schafmail.de schrott-email.de secretemail.de secure-mail.biz secure-mail.cc
selfdestructingmail.com sendspamhere.com senseless-entertainment.com services391.com
sharklasers.com shieldemail.com shiftmail.com shitmail.me shitmail.org shitware.nl
shmeriously.com shortmail.net shotmail.ru showslow.de sibmail.com sify.com.tk
sinnlos-mail.de siteposter.net skeefmail.com slaskpost.se slave-auctions.net
slopsbox.com slowslow.de slsrs.com smashmail.de smailpro.com smellfear.com
snakemail.com sneakemail.com sneakmail.de snkmail.com sofimail.com sofort-mail.de
sofortmail.de sogetthis.com sohu.com.tk solow.tk soisz.com soon.it spam-be-gone.com
spam.la spam.su spam4.me spamail.de spamarrest.com spamavert.com spambob.com
spambob.net spambob.org spambog.com spambog.de spambog.net spambog.ru
spambox.info spambox.irishspringrealty.com spambox.org spambox.us spamcannon.com
spamcannon.net spamcero.com spamcon.org spamcorptastic.com spamcowboy.com
spamcowboy.net spamcowboy.org spamday.com spamex.com spamfree.eu spamfree24.com
spamfree24.de spamfree24.eu spamfree24.info spamfree24.net spamfree24.org
spamgoes.in spamgourmet.com spamgourmet.net spamgourmet.org spamherelots.com
spamhereplease.com spamhole.com spamify.com spaminator.de spamkill.info
spaml.com spaml.de spammotel.com spamobox.com spamoff.de spamslicer.com
spamspot.com spamstack.net spamthis.co.uk spamthisplease.com spamtrail.com
spamtroll.net speed.1s.fr spoofing.de squizzy.de ssoia.com startkeys.com
stexsy.com stinkefinger.net stop-my-spam.cf stop-my-spam.com stop-my-spam.ga
stop-my-spam.ml stop-my-spam.tk streetwisemail.com stuffmail.de super-auswahl.de
supergreatmail.com supermailer.jp superrito.com superstachel.de suremail.info
svk.jp sweetxxx.de tafmail.com tagyourself.com talkinator.com tapchicuoihoi.com
techemail.com techgroup.me teewars.org teleworm.com teleworm.us temp-mail.com
temp-mail.de temp-mail.org temp-mail.ru temp.emeraldwebmail.com temp.headstrong.de
tempail.com tempalias.com tempe-mail.com tempemail.biz tempemail.co.za
tempemail.com tempemail.net tempinbox.co.uk tempinbox.com tempmail.co tempmail.com
tempmail.de tempmail.eu tempmail.it tempmail.net tempmail.org tempmail.plus
tempmail.us tempmail2.com tempmaildemo.com tempmailer.com tempmailer.de
tempmailo.com tempomail.fr temporarily.de temporarioemail.com.br temporaryemail.net
temporaryemail.us temporaryforwarding.com temporaryinbox.com temporarymailaddress.com
tempthe.net tempymail.com thanksnospam.info thankyou2010.com thc.st thelimestones.com
thisisnotmyrealemail.com thismail.net throwam.com throwawayemailaddress.com
throwawaymail.com tilien.com tmail.ws tmailinator.com toiea.com toomail.biz
topranklist.de tradermail.info trash-amil.com trash-mail.at trash-mail.cf
trash-mail.com trash-mail.de trash-mail.ga trash-mail.gq trash-mail.ml
trash-mail.tk trash2009.com trash2010.com trash2011.com trashbox.eu trashdevil.com
trashdevil.de trashemail.de trashmail.at trashmail.com trashmail.de trashmail.me
trashmail.net trashmail.org trashmail.ws trashmailer.com trashymail.com
trashymail.net trayna.com trbvm.com trbvn.com trialmail.de trickmail.net
trillianpro.com tryalert.com turual.com twinmail.de tyldd.com uggsrock.com
umail.net uplipht.com uroid.com us.af valemail.net venompen.com veryrealemail.com
viditag.com viewcastmedia.com viewcastmedia.net viewcastmedia.org viralplays.com
vkcode.ru vomoto.com vpn.st vsimcard.com vubby.com wasteland.rfc822.org
webemail.me weg-werf-email.de wegwerf-email-addressen.de wegwerf-emails.de
wegwerfadresse.de wegwerfemail.com wegwerfemail.de wegwerfmail.de wegwerfmail.info
wegwerfmail.net wegwerfmail.org wegwerpmailadres.nl wetrainbayarea.com
wetrainbayarea.org wh4f.org whatiaas.com whatpaas.com whopy.com whtjddn.33mail.com
whyspam.me wilemail.com willhackforfood.biz willselfdestruct.com winemaven.info
wolfsmail.tk wollan.info worldspace.link wronghead.com wuzup.net wuzupmail.net
www.e4ward.com www.gishpuppy.com www.mailinator.com wwwnew.eu x.ip6.li xagloo.co
xagloo.com xemaps.com xents.com xmaily.com xoxy.net xyzfree.net yapped.net
yeah.net yep.it yogamaven.com yomail.info yopmail.com yopmail.fr yopmail.gq
yopmail.net you-spam.com youmail.ga youmailr.com yourdomain.com yp.mail.tk
yuurok.com z1p.biz za.com zebins.com zebins.eu zehnminuten.de zehnminutenmail.de
zetmail.com zippymail.info zoaxe.com zoemail.com zoemail.net zoemail.org
zomg.info zxcv.com zxcvbnm.com zzz.com
`;

export const DISPOSABLE_EMAIL_DOMAINS: ReadonlySet<string> = new Set(
  RAW_DISPOSABLE_DOMAINS.trim()
    .split(/\s+/)
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean),
);

/**
 * Checks whether a domain or any of its parent labels matches the disposable/temp-mail blocklist.
 */
export function isDisposableEmailDomain(rawDomain: string): boolean {
  const domain = rawDomain.trim().toLowerCase().replace(/\.+$/, '');
  if (!domain) return true;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;

  const parts = domain.split('.');
  for (let i = 1; i < parts.length - 1; i += 1) {
    const parent = parts.slice(i).join('.');
    if (DISPOSABLE_EMAIL_DOMAINS.has(parent)) return true;
  }
  return false;
}
