(() => {
  const section = document.getElementById("sosiale-medier");
  if (!section) return;
  const grid = section.querySelector(".fb-social-grid");
  const status = section.querySelector(".fb-social-status");
  const lang = document.documentElement.lang || "no";
  const translations = {
  "no": {
    "empty": "Nye innlegg vises her etter publisering. Følg meg på Facebook eller Instagram i mellomtiden.",
    "error": "Innleggene kan ikke hentes akkurat nå. Se kanalene direkte.",
    "book": "Bok",
    "art": "Kunst",
    "openBook": "Utforsk boken",
    "openArt": "Se kunstverket",
    "facebook": "Se Facebook-innlegget",
    "instagram": "Se Instagram-profilen"
  },
  "en": {
    "empty": "New posts appear here after publication. Follow me on Facebook or Instagram in the meantime.",
    "error": "Posts are temporarily unavailable. View the social channels directly.",
    "book": "Book",
    "art": "Art",
    "openBook": "Explore the book",
    "openArt": "View artwork",
    "facebook": "View Facebook post",
    "instagram": "View Instagram profile"
  },
  "fr": {
    "empty": "Les nouvelles publications apparaîtront ici. En attendant, suivez-moi sur Facebook ou Instagram.",
    "error": "Les publications sont momentanément indisponibles. Consultez les réseaux directement.",
    "book": "Livre",
    "art": "Art",
    "openBook": "Découvrir le livre",
    "openArt": "Voir l’œuvre",
    "facebook": "Voir la publication Facebook",
    "instagram": "Voir le profil Instagram"
  },
  "es": {
    "empty": "Las nuevas publicaciones aparecerán aquí. Mientras tanto, sígueme en Facebook o Instagram.",
    "error": "Las publicaciones no están disponibles en este momento. Consulta las redes directamente.",
    "book": "Libro",
    "art": "Arte",
    "openBook": "Descubre el libro",
    "openArt": "Ver la obra",
    "facebook": "Ver publicación en Facebook",
    "instagram": "Ver perfil de Instagram"
  },
  "de": {
    "empty": "Neue Beiträge erscheinen hier nach der Veröffentlichung. Folge mir in der Zwischenzeit auf Facebook oder Instagram.",
    "error": "Beiträge sind vorübergehend nicht verfügbar. Besuche die Kanäle direkt.",
    "book": "Buch",
    "art": "Kunst",
    "openBook": "Buch entdecken",
    "openArt": "Kunstwerk ansehen",
    "facebook": "Facebook-Beitrag ansehen",
    "instagram": "Instagram-Profil ansehen"
  },
  "ru": {
    "empty": "Новые публикации появятся здесь после выхода. Пока подписывайтесь на меня в Facebook или Instagram.",
    "error": "Публикации временно недоступны. Откройте соцсети напрямую.",
    "book": "Книга",
    "art": "Искусство",
    "openBook": "О книге",
    "openArt": "Смотреть работу",
    "facebook": "Смотреть публикацию в Facebook",
    "instagram": "Профиль Instagram"
  }
};
  const locale = lang.toLowerCase().split('-')[0];
  const labels = translations[locale === 'nb' || locale === 'nn' ? 'no' : locale] || translations.en;
  const make = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value) node.textContent = value;
    return node;
  };
  const https = (value, hosts) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && !url.port && hosts.includes(url.hostname) ? url.href : null;
    } catch { return null; }
  };
  const link = (url, text) => {
    const a = make("a", "fb-social-link", text);
    a.href = url; a.rel = "noopener noreferrer"; a.target = "_blank";
    return a;
  };
  const render = (item) => {
    const source = https(item.sourceUrl, ["books.freddybremseth.com","art.freddybremseth.com"]);
    const image = https(item.image, ["books.freddybremseth.com","ereapsfcsqtdmzosgnnn.supabase.co"]);
    const date = new Date(item.publishedAt);
    if (!source || !image || !Number.isFinite(date.getTime()) || date.getTime() > Date.now()) return null;
    const article = make("article", "fb-social-card");
    const imageLink = make("a", "fb-social-image");
    imageLink.href = source;
    const img = make("img", "");
    img.alt = String(item.title || ""); img.src = image; img.loading = "lazy"; img.decoding = "async";
    imageLink.append(img);
    const copy = make("div", "fb-social-copy");
    const stamp = make("time", "fb-social-date", new Intl.DateTimeFormat(lang, {dateStyle:"medium",timeZone:"Europe/Madrid"}).format(date));
    stamp.dateTime = date.toISOString();
    copy.append(make("span","fb-social-kind",item.category === "book" ? labels.book : labels.art),stamp,make("h3","",String(item.title || "")));
    // Keep the readable caption, without displaying raw tracking URLs.
    const caption = String(item.text || "").replace(/https?:\/\/[^\s]+/g,"").trim();
    copy.append(make("p","fb-social-caption",caption));
    const links = make("div","fb-social-links");
    links.append(link(source,item.category === "book" ? labels.openBook : labels.openArt));
    const fb = https(item.facebookUrl, ["www.facebook.com"]);
    const ig = https(item.instagramUrl, ["www.instagram.com"]);
    if (fb) links.append(link(fb,labels.facebook));
    if (ig) links.append(link(ig,labels.instagram));
    copy.append(links); article.append(imageLink,copy);
    return article;
  };
  fetch("/api/freddy-social-feed", {headers:{accept:"application/json"}})
    .then(res => { if (!res.ok) throw Error("Feed unavailable"); return res.json(); })
    .then(payload => {
      if (!Array.isArray(payload.items)) throw Error("Invalid feed");
      const posts = payload.items.slice(0,12).map(render).filter(Boolean);
      grid.replaceChildren(...posts);
      status.textContent = posts.length ? "" : labels.empty;
      status.hidden = posts.length > 0;
    })
    .catch(() => { status.textContent = labels.error; status.hidden = false; });
})();