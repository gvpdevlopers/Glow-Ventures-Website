import { Router } from 'express';

// People with SMM Support access and their SMM Support role. Adding people, removing
// them and passwords are handled in Glow Hub; managers set Team or Senior here.
export function createTeamRouter(people, profiles) {
  const router = Router();
  router.get('/', async (_req, res, next) => {
    try { res.json({ people: await people.everyone() }); } catch (error) { next(error); }
  });
  router.patch('/:id', async (req, res, next) => {
    try {
      const role = req.body?.role;
      if (!['team', 'senior'].includes(role)) return res.status(400).json({ error: 'Choose Team or Senior.' });
      const person = (await people.everyone()).find((item) => item.id === req.params.id);
      if (!person) return res.status(404).json({ error: 'This person does not have SMM Support access.' });
      if (person.role === 'admin') return res.status(400).json({ error: 'People who can manage SMM Support always act as Senior. Change their access in Admin → People.' });
      if (person.role === 'viewer') return res.status(400).json({ error: 'This person can only view SMM Support. Give them Can edit in Admin → People first.' });
      await profiles.set(person.id, role);
      res.json({ person: { ...person, role } });
    } catch (error) { next(error); }
  });
  return router;
}
