import { Link, useLocation } from 'react-router-dom';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem
} from '@/components/ui/sidebar';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@/components/ui/collapsible';
import { type Icon } from '@tabler/icons-react';
import { IconChevronRight, IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface NavItem {
  title: string;
  url?: string;
  icon?: Icon;
  items?: NavItem[];
  badge?: React.ReactNode;
}

export function NavMain({ items }: { items: NavItem[] }) {
  const location = useLocation();
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});

  const toggleItem = (title: string) => {
    setOpenItems((prev) => ({
      ...prev,
      [title]: !prev[title]
    }));
  };

  const renderMenuItem = (item: NavItem, level = 0) => {
    const hasChildren = item.items && item.items.length > 0;
    const isOpen = openItems[item.title];
    const isActive = item.url === location.pathname;

    return (
      <SidebarMenuItem key={item.title}>
        {hasChildren ? (
          <Collapsible
            open={isOpen}
            onOpenChange={() => toggleItem(item.title)}
            className="w-full rounded-lg"
          >
            <CollapsibleTrigger asChild>
              <SidebarMenuButton
                className={cn(
                  'flex items-center justify-between gap-2 rounded-lg ',
                  'text-black hover:bg-medicareLink hover:text-white',
                  'focus-visible:ring-slate-300 0',
                  level > 0 ? 'pl-2' : ''
                )}
              >
                <div className="flex items-center gap-2">
                  {item.icon && <item.icon size={16} />}
                  <span>{item.title}</span>
                </div>
                {isOpen ? (
                  <IconChevronDown size={14} className=" " />
                ) : (
                  <IconChevronRight size={14} className=" " />
                )}
              </SidebarMenuButton>
            </CollapsibleTrigger>

            <CollapsibleContent className="mt-1 animate-in slide-in-from-left-3">
              <SidebarMenuSub>
                {item.items?.map((subItem) => (
                  <SidebarMenuSubItem key={subItem.title}>
                    {subItem.items && subItem.items.length > 0 ? (
                      renderMenuItem(subItem, level + 1)
                    ) : (
                      <SidebarMenuSubItem key={subItem.title}>
                        {subItem.items && subItem.items.length > 0 ? (
                          renderMenuItem(subItem, level + 1)
                        ) : (
                          <SidebarMenuSubButton
                            asChild
                            className={cn(
                              '',
                              'text-black hover:bg-medicareLink hover:text-white',
                              'data-[active=true]:bg-medicareLink data-[active=true]:font-semibold data-[active=true]:text-white'
                            )}
                          >
                            <Link
                              to={subItem.url || '#'}
                              className="flex items-center gap-2"
                            >
                              {subItem.icon && <subItem.icon size={16} />}
                              <span className="text-xs">{subItem.title}</span>
                              {subItem.badge && <span className="ml-auto">{subItem.badge}</span>}
                            </Link>
                          </SidebarMenuSubButton>
                        )}
                      </SidebarMenuSubItem>
                    )}
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <SidebarMenuButton
            asChild
            isActive={isActive}
            className={cn(
              'rounded-lg ',
              'text-black hover:bg-medicareLink hover:text-white',
              'data-[active=true]:bg-medicareLink data-[active=true]:font-semibold data-[active=true]:text-white',
              level > 0 ? 'pl-2' : ''
            )}
          >
            <Link to={item.url || '#'} className="flex items-center gap-2">
              {item.icon && <item.icon size={16} />}
              <span>{item.title}</span>
              {item.badge && <span className="ml-auto">{item.badge}</span>}
            </Link>
          </SidebarMenuButton>
        )}
      </SidebarMenuItem>
    );
  };

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>{items.map((item) => renderMenuItem(item))}</SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}