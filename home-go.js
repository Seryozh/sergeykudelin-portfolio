// Links sent before the tool moved to /find still work: a code in the address goes to the tool with it.
{
  const code = new URLSearchParams(location.search).get("r"), mark = location.hash.slice(1);
  if (code || /^[a-z0-9]{4,40}$/i.test(mark)) location.replace("/find" + location.search + location.hash);
}
