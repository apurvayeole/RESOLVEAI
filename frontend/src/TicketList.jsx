import TicketRow from './TicketRow';

function TicketList({ tickets, user, onStatusChange, onSummarize }) {
  return (
    <ul>
      {tickets.map((t) => (
        <TicketRow
          key={t.id}
          ticket={t}
          user={user}
          onStatusChange={onStatusChange}
          onSummarize={onSummarize}
        />
      ))}
    </ul>
  );
}

export default TicketList;
