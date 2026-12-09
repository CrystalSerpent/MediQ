// Logo MediQ: dipakai di header dan footer.
export default function Brand() {
  return (
    <a className="brand" href="./" aria-label="MediQ, beranda">
      <span className="brand__mark" aria-hidden="true">M</span>
      <span className="brand__name">MediQ</span>
    </a>
  );
}
