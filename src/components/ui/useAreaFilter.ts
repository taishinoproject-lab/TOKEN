import { useEffect, useState } from "react";
import { areaFilterSearch, parseAreaFilter, type AreaFilter } from "../../lib/area-filter";

/** 絞り込みを URL と合わせる。ほかのページから戻ったときも、絞り込みを残す */
export function useAreaFilter(): [AreaFilter, (next: AreaFilter) => void] {
  const [filter, setFilter] = useState<AreaFilter>({});
  useEffect(() => {
    setFilter(parseAreaFilter(window.location.search));
  }, []);
  const onFilter = (next: AreaFilter) => {
    setFilter(next);
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", pathname + areaFilterSearch(next, search) + hash);
  };
  return [filter, onFilter];
}
