import { BellOutlined, CalendarOutlined, ClearOutlined, PlusOutlined, UndoOutlined } from "@/shared/icons";
import { Card, Col, Row } from "@/components/ui/controls";
import { useRef, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FullTextSearch } from "@/components/inputs/FullTextSearch";
import { TooltipButton } from "@/components/layout/TooltipButton";
import tableStyles from "@/components/tables/AppTable.module.css";
import { BenchBookingCreate } from "../components/BenchBookingCreate";
import { UpNextDrawer } from "../slot-alerts";
import { CalendarFeedModal } from "../scheduling/CalendarFeedModal";
import {
  MyBookingTable,
  type MyBookingTableHandle,
} from "../components/MyBookingTable";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";

export const MyBookings = () => {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 500);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const tableRef = useRef<MyBookingTableHandle>(null);

  const handleModalClose = () => {
    setIsModalOpen(false);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    tableRef.current?.resetFilters();
  };

  const refetchData = () => {
    tableRef.current?.refetch();
  };

  return (
    <div className={tableStyles.registerPage}>
      <PageHeader title="My bookings" description="Your bench bookings, coming up and past." />
      <Card className={`${tableStyles.tableCard} ${tableStyles.registerCard}`}>
        <Row className={tableStyles.toolbar}>
          <Col flex="auto">
            <FullTextSearch
              className={tableStyles.search}
              value={searchInput}
              onSearch={setSearchInput}
              placeholder="Search by status, bench name, booking code, etc."
            />
          </Col>
          <Col flex="auto" className={tableStyles.actions}>
            <TooltipButton
              responsive
              tooltip="Clear filters and sorting"
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
            >
              Reset
            </TooltipButton>
            <TooltipButton
              responsive
              tooltip="Reload bookings"
              icon={<UndoOutlined />}
              onClick={refetchData}
            >
              Refresh
            </TooltipButton>
            <span className="tw:contents" data-tour="my-bookings-slot-alerts">
            <TooltipButton
              responsive
              tooltip="Get notified when a busy bench frees up"
              icon={<BellOutlined />}
              onClick={() => setIsAlertsOpen(true)}
            >
              Slot alerts
            </TooltipButton>
            </span>
            <TooltipButton
              responsive
              tooltip="See your bookings in Outlook or another calendar"
              icon={<CalendarOutlined />}
              onClick={() => setIsCalendarOpen(true)}
            >
              Calendar
            </TooltipButton>
            <TooltipButton
              responsive
              tooltip="Book a bench"
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsModalOpen(true)}
            >
              New booking
            </TooltipButton>
          </Col>
        </Row>

        <div className="tw:contents" data-tour="my-bookings-table">
          <MyBookingTable ref={tableRef} search={debouncedSearch} />
        </div>

        <CalendarFeedModal open={isCalendarOpen} onClose={() => setIsCalendarOpen(false)} />

        <UpNextDrawer open={isAlertsOpen} initialTab="alerts" onClose={() => setIsAlertsOpen(false)} />

        {isModalOpen && (
          <BenchBookingCreate
            modalProps={{ open: isModalOpen, onCancel: handleModalClose }}
            closeModal={handleModalClose}
            refetchBooking={refetchData}
          />
        )}
      </Card>
    </div>
  );
};

export default MyBookings;
