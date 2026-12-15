export type HierarchyList = {
  id: string;
  name: string;
  color: string | null;
  icon: string;
};

export type HierarchyFolder = {
  id: string;
  name: string;
  icon: string;
  color: string | null;
  lists: HierarchyList[];
  children?: HierarchyFolder[];
};

export type HierarchySpace = {
  id: string;
  name: string;
  icon: string;
  color: string;
  folders: HierarchyFolder[];
  lists: HierarchyList[];
};

export type HierarchyWorkspace = {
  id: string;
  name: string;
  icon: string;
  color: string;
  spaces: HierarchySpace[];
};
