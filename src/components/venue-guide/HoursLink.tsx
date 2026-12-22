// 刀のページの展示の欄と、展覧会のページに出す、館の利用案内へのリンク（D-040）。
import "./guide.css";

export default function HoursLink({ href }: { href: string }) {
  return (
    <p className="hours-link">
      <a href={href} rel="noopener noreferrer" target="_blank">
        開館時間・休館日を確認する ↗
      </a>
    </p>
  );
}
