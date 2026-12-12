import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as messagesApi from '../src/api/messages';
import type { EventMessage } from '../src/api/types';
import { EventQuestions } from '../src/components/EventQuestions';
import { makeUser, renderWithProviders } from './test-utils';

const message = (id: string, authorId: string, text: string, fromOrganizer = false): EventMessage => ({
  id,
  text,
  createdAt: new Date().toISOString(),
  author: { id: authorId, name: authorId === 'org' ? 'Maya' : 'Ravi' },
  fromOrganizer,
});

const thread = [message('m1', 'u1', 'Is there parking?'), message('m2', 'org', 'Yes, <b>behind</b> the hall.', true)];
const render = (user = makeUser() as ReturnType<typeof makeUser> | null) =>
  renderWithProviders(<EventQuestions eventId="e1" organizerId="org" />, { user, route: '/events/e1' });

afterEach(() => vi.restoreAllMocks());

describe('event questions', () => {
  it('shows messages as plain text and marks the organizer', async () => {
    vi.spyOn(messagesApi, 'listMessages').mockResolvedValue(thread);
    const { container } = render(null);

    expect(await screen.findByText('Yes, <b>behind</b> the hall.')).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getAllByText('Organizer')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Log in to ask a question' })).toHaveAttribute(
      'href',
      '/login?next=%2Fevents%2Fe1',
    );
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('posts a message, clears the box and shows it', async () => {
    const list = vi.spyOn(messagesApi, 'listMessages').mockResolvedValue([]);
    const post = vi.spyOn(messagesApi, 'postMessage').mockImplementation(async () => {
      list.mockResolvedValue([message('m3', 'u1', 'What time?')]);
      return message('m3', 'u1', 'What time?');
    });
    const user = userEvent.setup();
    render();

    expect(await screen.findByText('No messages yet. Ask the first question.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
    await user.type(screen.getByLabelText('Your question or comment'), '  What time?  ');
    await user.click(screen.getByRole('button', { name: 'Post' }));

    expect(post).toHaveBeenCalledWith('e1', 'What time?');
    expect(await screen.findByText('What time?', { selector: 'p' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Your question or comment')).toHaveValue(''));
  });

  it('keeps what was typed when posting fails', async () => {
    vi.spyOn(messagesApi, 'listMessages').mockResolvedValue([]);
    vi.spyOn(messagesApi, 'postMessage').mockRejectedValue(new Error('You are posting too fast'));
    const user = userEvent.setup();
    render();

    await user.type(screen.getByLabelText('Your question or comment'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Post' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('You are posting too fast');
    expect(screen.getByLabelText('Your question or comment')).toHaveValue('Hello');
  });

  it('offers delete on your own messages only, and on all of them to the organizer', async () => {
    vi.spyOn(messagesApi, 'listMessages').mockResolvedValue(thread);
    const remove = vi.spyOn(messagesApi, 'deleteMessage').mockResolvedValue();
    const user = userEvent.setup();

    const own = render();
    await screen.findByText('Is there parking?');
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
    own.unmount();

    render(makeUser({ id: 'org', role: 'organizer' }));
    await screen.findByText('Is there parking?');
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2);
    await user.click(screen.getAllByRole('button', { name: 'Delete' })[0]!);
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(remove).toHaveBeenCalledWith('e1', 'm1');
  });
});
