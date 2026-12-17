import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProjectFromTemplate,
  buildProjectFromServiceRequest,
  computeProjectMetrics,
  formatProjectStatusUpdate,
} from '../src/lib/projectTemplates';
import { getFreelancerCraftConfig, resolveFreelancerCraft } from '../src/lib/freelancerCraft';
import { Client, ServiceRequest } from '../src/types';

describe('Client Projects helpers', () => {
  it('builds a web_dev project with balanced milestone amounts summing to budget', () => {
    const project = buildProjectFromTemplate({
      title: 'Acme Marketing Redesign',
      category: 'web_dev',
      totalBudget: 35000,
    });

    assert.equal(project.category, 'web_dev');
    assert.equal(project.milestones.length, 3);
    const sum = project.milestones.reduce((acc, m) => acc + m.amount, 0);
    assert.equal(sum, 35000);
    assert.ok(project.scopeItems.length >= 4);
    assert.equal(project.revisionsUsed, 0);
    assert.equal(project.revisionsIncluded, 2);
  });

  it('computes scope percentage, invoiced totals, and over-revision flag', () => {
    const project = buildProjectFromTemplate({
      title: 'SaaS Dashboard',
      category: 'web_dev',
      totalBudget: 50000,
    });

    project.scopeItems[0].done = true;
    project.scopeItems[1].done = true;
    project.milestones[0].status = 'invoiced';
    project.milestones[1].status = 'completed';
    project.revisionsUsed = 3;

    const metrics = computeProjectMetrics(project);
    assert.equal(metrics.effectiveBudget, 50000);
    assert.equal(metrics.invoicedAmount, project.milestones[0].amount);
    assert.equal(metrics.readyToInvoiceAmount, project.milestones[1].amount);
    assert.equal(metrics.scopePct, 50);
    assert.equal(metrics.isOverRevisions, true);
  });

  it('formats a clean client status update including staging link and next milestone', () => {
    const client: Client = {
      id: 'c1',
      name: 'Acme Studio',
      phone: '+919999999999',
      email: 'acme@example.com',
      currency: 'INR',
      defaultRate: 2000,
      createdAt: Date.now(),
    };
    const project = buildProjectFromTemplate({
      title: 'Next.js Storefront',
      category: 'web_dev',
      totalBudget: 40000,
    });
    project.links.stagingUrl = 'https://staging.acme.test';

    const text = formatProjectStatusUpdate(client, project);
    assert.ok(text.includes('Next.js Storefront (Acme Studio)'));
    assert.ok(text.includes('https://staging.acme.test'));
    assert.ok(text.includes('Next Milestone:'));
  });

  it('builds a project from optional portfolio serviceRequest.projectBrief and returns null when empty', () => {
    const emptyReq: ServiceRequest = {
      id: 'r1',
      userId: 'u1',
      clientName: 'Plain Lead',
      contactName: 'Plain Lead',
      contactPhone: '',
      contactEmail: 'plain@example.com',
      projectDetails: 'Just saying hi',
      status: 'pending',
      createdAt: Date.now(),
    };
    assert.equal(buildProjectFromServiceRequest(emptyReq), null);

    const richReq: ServiceRequest = {
      ...emptyReq,
      id: 'r2',
      projectBrief: {
        title: 'E-commerce Storefront',
        category: 'web_dev',
        budget: 45000,
        deadline: '2026-12-31',
        techStack: ['Next.js', 'Stripe'],
        deliverables: ['Product catalog', 'Checkout flow'],
        designUrl: 'https://figma.com/file/abc',
      },
    };
    const created = buildProjectFromServiceRequest(richReq);
    assert.ok(created);
    assert.equal(created.title, 'E-commerce Storefront');
    assert.equal(created.category, 'web_dev');
    assert.equal(created.totalBudget, 45000);
    assert.deepEqual(created.techStack, ['Next.js', 'Stripe']);
    assert.equal(created.scopeItems.length, 2);
    assert.equal(created.links.designUrl, 'https://figma.com/file/abc');
  });

  it('diversifies client tabs and labels by freelancer craft', () => {
    assert.equal(resolveFreelancerCraft({ professionalTitle: 'Web Developer' }), 'web_dev');
    const webCfg = getFreelancerCraftConfig({ professionalTitle: 'Web Developer' });
    assert.equal(webCfg.showWorkLogs, false);
    assert.equal(webCfg.showProjects, true);
    assert.equal(webCfg.defaultClientTab, 'projects');
    assert.equal(webCfg.showShootRate, false);

    assert.equal(resolveFreelancerCraft({ professionalTitle: 'Video Editor' }), 'video');
    const videoCfg = getFreelancerCraftConfig({ professionalTitle: 'Video Editor' });
    assert.equal(videoCfg.showWorkLogs, true);
    assert.equal(videoCfg.showProjects, true);
    assert.equal(videoCfg.defaultClientTab, 'work');
    assert.equal(videoCfg.showShootRate, true);

    assert.equal(resolveFreelancerCraft({ professionalTitle: 'UI/UX Designer' }), 'design');
    assert.equal(resolveFreelancerCraft({ professionalTitle: 'Consultant' }), 'consulting');
  });
});
